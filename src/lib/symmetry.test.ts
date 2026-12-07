import { describe, expect, it } from 'vitest'
import { SpaceGroupsData } from '@chemistry/space-groups'
import { parseCif } from './cif'
import {
  parseSymop,
  composeOps,
  opKey,
  checkClosure,
  resolveSpaceGroup,
  expectedOpCount,
  applySymop,
} from './symmetry'

describe('space-group data integrity (guards the dependency)', () => {
  it('covers all 230 numbers', () => {
    const ids = new Set(SpaceGroupsData.map((s) => s.id))
    for (let n = 1; n <= 230; n++) expect(ids.has(n), `SG ${n}`).toBe(true)
  })
  it('every setting is closed and contains identity', () => {
    for (const e of SpaceGroupsData) {
      const ops = e.s.map((s) => parseSymop(s)!)
      expect(ops.every(Boolean), `parse ${e.id} ${e.hs}`).toBe(true)
      const { closed, hasIdentity } = checkClosure(ops)
      expect(closed, `closure ${e.id} ${e.hs}`).toBe(true)
      expect(hasIdentity, `identity ${e.id} ${e.hs}`).toBe(true)
    }
  })
})

describe('resolution', () => {
  it('resolves rutile by Hall symbol', () => {
    const r = resolveSpaceGroup({ itNumber: 136, hm: 'P 42/m n m', hall: '-P 4n 2n' })!
    expect(r.number).toBe(136)
    expect(r.operations.length).toBe(16)
    expect(r.source).toBe('hall')
  })
  it('resolves calcite R-3c in hexagonal setting (36 ops)', () => {
    const r = resolveSpaceGroup({ itNumber: 167, hm: 'R -3 c :H', hall: null })!
    expect(r.operations.length).toBe(36)
    expect(expectedOpCount(r)).toBe(36)
  })
  it('resolves calcite R-3c in rhombohedral setting (12 ops) via Hall', () => {
    const r = resolveSpaceGroup({ itNumber: 167, hm: 'R -3 c :R', hall: '-P 3* 2n' })!
    expect(r.operations.length).toBe(12)
  })
  it('resolves R3 #146 (previously missing)', () => {
    expect(resolveSpaceGroup({ itNumber: 146, hm: 'R 3', hall: null })!.number).toBe(146)
  })
  it('resolves gypsum-I I2/c setting via Hall (not the C2/c default)', () => {
    const r = resolveSpaceGroup({ itNumber: 15, hm: 'I 1 2/c 1', hall: '-I 2yc' })!
    expect(r.number).toBe(15)
    expect(r.hall).toBe('-I 2yc')
    expect(r.operations.length).toBe(8)
  })
  it('resolves beryl #192 by number (24 ops), stripping the trailing S setting marker', () => {
    const r = resolveSpaceGroup({ itNumber: 192, hm: 'P 6/m c c S', hall: null })!
    expect(r.number).toBe(192)
    expect(r.operations.length).toBe(24)
  })
  it('returns null for an unresolvable group', () => {
    expect(resolveSpaceGroup({ itNumber: null, hm: 'nonsense', hall: null })).toBeNull()
  })
})

describe('operation algebra', () => {
  it('composeOps applies b then a, with unwrapped translation', () => {
    // a: (x+1/2, y, z); b: (-x, -y, z)  -> a∘b = (-x+1/2, -y, z)
    const a = parseSymop('x+1/2, y, z')!
    const b = parseSymop('-x, -y, z')!
    const c = composeOps(a, b)
    const p = applySymop(c, [0.2, 0.3, 0.4])
    expect(p[0]).toBeCloseTo(0.3, 6) // -0.2+0.5 = 0.3
    expect(p[1]).toBeCloseTo(0.7, 6) // -0.3 wrapped = 0.7
    expect(p[2]).toBeCloseTo(0.4, 6)
  })
  it('opKey is invariant under integer translation shifts', () => {
    const a = parseSymop('-y+1, x, z')!
    const b = parseSymop('-y, x, z')!
    expect(opKey(a)).toBe(opKey(b))
  })
  it('checkClosure rejects an incomplete set', () => {
    const ops = [parseSymop('x,y,z')!, parseSymop('-x,-y,z')!]
    // missing the products that would close a 4-fold rotation; this 2-op set IS closed (inversion)
    expect(checkClosure(ops).closed).toBe(true)
    const partial = [parseSymop('x,y,z')!, parseSymop('-y,x,z')!] // 4-fold needs 4 ops
    expect(checkClosure(partial).closed).toBe(false)
  })
})

describe('cif.ts symmetry integration', () => {
  const cell = `data_test
_cell_length_a 4.0
_cell_length_b 4.0
_cell_length_c 4.0
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
`
  const naSite = `loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
Na1 Na 0 0 0
`
  it('generates symops from the space group when the CIF omits them (Fm-3m -> 4 Na)', () => {
    const cif = `${cell}_space_group_IT_number 225\n_symmetry_space_group_name_H-M 'F m -3 m'\n${naSite}`
    const r = parseCif(cif, 'no-symops-fm3m')
    expect(r.report.errors).toEqual([])
    expect(r.structure).not.toBeNull()
    expect(r.structure!.spaceGroupNumber).toBe(225)
    expect(r.structure!.symmetryOperations.length).toBe(192)
    expect(r.structure!.atoms.length).toBe(4)
    expect(r.structure!.atoms.every((a) => a.element === 'Na')).toBe(true)
    expect(r.report.info.join(' ')).toMatch(/generated 192/)
  })
  it('refuses to assume P1 when no symops and no resolvable space group', () => {
    const r = parseCif(`${cell}${naSite}`, 'no-symops-no-sg')
    expect(r.structure).toBeNull()
    expect(r.report.errors.join(' ')).toMatch(/refusing to assume P1/i)
  })
})