import { describe, expect, it } from 'vitest'
import { SpaceGroupsData } from '@chemistry/space-groups'
import type { CifSite, StructureData } from '../types/mineral'
import {
  BUNDLED_BERYL_CIF,
  BUNDLED_CALCITE_CIF,
  BUNDLED_FORSTERITE_CIF,
  BUNDLED_GROSSULAR_CIF,
  BUNDLED_GYPSUM_CIF,
  BUNDLED_HALITE_CIF,
  BUNDLED_PYRITE_CIF,
  BUNDLED_QUARTZ_CIF,
  BUNDLED_RUTILE_CIF,
} from '../data/library'
import { parseCif } from './cif'
import { applySymop, checkClosure, composeOps, opKey, parseSymop, type SymOp } from './symmetry'
import {
  analyzeSiteSymmetry,
  classifySitePointGroup,
  SITE_SYMMETRY_ROUNDING_TOLERANCE,
  SITE_SYMMETRY_TOLERANCE,
  type SiteSymmetryOperation,
} from './siteSymmetry'

function site(label: string, element: string, fract: [number, number, number], multiplicity = 1): CifSite {
  return { label, element, fract, occupancy: 1, multiplicity, wyckoff: null, uij: null }
}

function structure(symmetryOperations: string[], sites: CifSite[]): StructureData {
  return {
    lattice: { a: 1, b: 1, c: 1, alpha: 90, beta: 90, gamma: 90 },
    volume: 1,
    z: null,
    spaceGroupName: 'synthetic',
    spaceGroupNumber: null,
    crystalSystem: 'triclinic',
    symmetryOperations,
    sites,
    atoms: [],
    densityDiffraction: null,
    densityMeasured: null,
    conditions: null,
    provenance: { kind: 'illustrative', source: 'site-symmetry test' },
    rawCif: '',
    validation: { errors: [], warnings: [], info: [] },
  }
}

function groupOperations(itNumber: number): string[] {
  return SpaceGroupsData.find((entry) => entry.id === itNumber)!.s
}

const byLabel = (s: StructureData) => {
  const result = analyzeSiteSymmetry(s)
  return { result, sites: new Map(result.sites.map((entry) => [entry.siteLabel, entry])) }
}

describe('literal stabilizers and periodic equivalence', () => {
  it('classifies a P1 general position as 1', () => {
    const { sites, result } = byLabel(structure(['x,y,z'], [site('X', 'Si', [0.123, 0.234, 0.345])]))
    expect(result.operationsValid).toBe(true)
    expect(sites.get('X')).toMatchObject({
      siteIndex: 0,
      element: 'Si',
      stabilizerOrder: 1,
      literalStabilizerOrder: 1,
      classification: '1',
      classificationStatus: 'confirmed',
      tolerance: SITE_SYMMETRY_TOLERANCE,
      orbitSize: 1,
      multiplicityComparison: 'matches',
      groupChecks: { closed: true, hasIdentity: true, uniqueRotationalParts: true },
    })
  })

  it('distinguishes a P-1 general position from its inversion centre', () => {
    const { sites } = byLabel(structure(groupOperations(2), [
      site('general', 'O', [0.123, 0.234, 0.345]),
      site('centre', 'O', [0, 0, 0]),
    ]))
    expect(sites.get('general')).toMatchObject({ stabilizerOrder: 1, classification: '1', orbitSize: 2 })
    expect(sites.get('centre')).toMatchObject({ stabilizerOrder: 2, classification: '-1', orbitSize: 1 })
  })

  it('classifies P2/m general, axis, plane and intersection positions', () => {
    const { sites } = byLabel(structure(groupOperations(10), [
      site('general', 'X', [0.123, 0.234, 0.345]),
      site('axis', 'X', [0, 0.31, 0]),
      site('plane', 'X', [0.31, 0, 0.27]),
      site('intersection', 'X', [0, 0, 0]),
    ]))
    expect(sites.get('general')).toMatchObject({ stabilizerOrder: 1, classification: '1' })
    expect(sites.get('axis')).toMatchObject({ stabilizerOrder: 2, classification: '2' })
    expect(sites.get('plane')).toMatchObject({ stabilizerOrder: 2, classification: 'm' })
    expect(sites.get('intersection')).toMatchObject({ stabilizerOrder: 4, classification: '2/m' })
  })

  it('classifies Pm on the mirror plane and not off it', () => {
    const { sites } = byLabel(structure(groupOperations(6), [
      site('on', 'X', [0.2, 0, 0.3]),
      site('off', 'X', [0.2, 0.01, 0.3]),
    ]))
    expect(sites.get('on')).toMatchObject({ stabilizerOrder: 2, classification: 'm' })
    expect(sites.get('off')).toMatchObject({ stabilizerOrder: 1, classification: '1' })
  })

  it('does not turn a 2_1 screw or c-glide into false site symmetry', () => {
    const screw = structure(['x,y,z', '-x,-y,z+1/2'], [site('axis', 'X', [0, 0, 0.2])])
    const glide = structure(['x,y,z', 'x,-y,z+1/2'], [site('plane', 'X', [0.2, 0, 0.3])])
    expect(analyzeSiteSymmetry(screw).sites[0]).toMatchObject({ stabilizerOrder: 1, classification: '1' })
    expect(analyzeSiteSymmetry(glide).sites[0]).toMatchObject({ stabilizerOrder: 1, classification: '1' })
  })

  it('finds C2/c order 2 and orbit size 4 at a special position', () => {
    const { sites, result } = byLabel(structure(groupOperations(15), [site('special', 'Ca', [0, 0, 0.25], 4)]))
    expect(result.operationCount).toBe(8)
    expect(sites.get('special')).toMatchObject({
      stabilizerOrder: 2,
      classification: '2',
      orbitSize: 4,
      multiplicityComparison: 'matches',
    })
  })

  it('finds Fm-3m origin order 48 and orbit size 4', () => {
    const { sites, result } = byLabel(structure(groupOperations(225), [site('origin', 'Ca', [0, 0, 0], 4)]))
    expect(result.operationCount).toBe(192)
    expect(sites.get('origin')).toMatchObject({
      stabilizerOrder: 48,
      classification: 'm-3m',
      orbitSize: 4,
      multiplicityComparison: 'matches',
    })
  })

  it('uses periodic equivalence and the inclusive literal tolerance boundary', () => {
    const ops = ['x,y,z', '-x,-y,-z']
    const { sites } = byLabel(structure(ops, [
      site('zero', 'X', [0, 0, 0]),
      site('one', 'X', [1, 0, 0]),
      site('not-close', 'X', [0.999, 0, 0]),
      site('at-tolerance', 'X', [0.000001, 0, 0]),
      site('just-outside', 'X', [0.0000011, 0, 0]),
      site('rounding-edge', 'X', [0.000002, 0, 0]),
    ]))
    expect(sites.get('zero')!.stabilizerOrder).toBe(2)
    expect(sites.get('one')!.stabilizerOrder).toBe(2)
    expect(sites.get('not-close')!.stabilizerOrder).toBe(1)
    expect(sites.get('at-tolerance')!.stabilizerOrder).toBe(2)
    expect(sites.get('just-outside')).toMatchObject({
      literalStabilizerOrder: 1,
      stabilizerOrder: 2,
      classificationStatus: 'rounding-compatible',
    })
    // The rounded inversion has a legitimate common fixed point at x=0.
    expect(sites.get('rounding-edge')).toMatchObject({
      stabilizerOrder: 2,
      classificationStatus: 'rounding-compatible',
      classification: '-1',
      tolerance: SITE_SYMMETRY_ROUNDING_TOLERANCE,
    })
  })

  it('accepts 0.9999995 as inversion-equivalent at the literal tolerance', () => {
    const { sites } = byLabel(structure(['x,y,z', '-x,-y,-z'], [site('near-one', 'X', [0.9999995, 0, 0])]))
    expect(sites.get('near-one')!.stabilizerOrder).toBe(2)
    expect(sites.get('near-one')!.classificationStatus).toBe('confirmed')
  })

  it('promotes a rounded -6 candidate only with a common fixed point', () => {
    const { sites } = byLabel(structure(groupOperations(174), [site('Al-like', 'Al', [0.333335, 0.66667, 0.9999985])]))
    expect(sites.get('Al-like')).toMatchObject({
      literalStabilizerOrder: 1,
      stabilizerOrder: 6,
      classification: '-6',
      classificationStatus: 'rounding-compatible',
      tolerance: SITE_SYMMETRY_ROUNDING_TOLERANCE,
      orbitSize: 1,
    })
  })

  it('rejects a larger near-stabilizer without a common fixed point', () => {
    // All four C2/m operations are near x=0.4999985, y=0 at 1e-5, but
    // their only common fixed point is x=y=0, which is not near the deposit.
    const { sites } = byLabel(structure(groupOperations(10), [site('inconsistent', 'X', [0.4999985, 0, 0.33])]))
    expect(sites.get('inconsistent')).toMatchObject({
      literalStabilizerOrder: 2,
      stabilizerOrder: 2,
      classification: 'm',
      classificationStatus: 'confirmed',
      tolerance: SITE_SYMMETRY_TOLERANCE,
    })
  })
})

describe('operation validation', () => {
  const badSets: Array<[string, string[], RegExp]> = [
    ['missing identity', ['-x,-y,-z', '-x,y,-z'], /identity/i],
    ['duplicate modulo one', ['x,y,z', 'x+1,y,z'], /duplicate/i],
    ['non-closed set', ['x,y,z', '-y,x,z'], /clos/i],
    ['zero determinant', ['x,y,z', 'x+y,x+y,z'], /determinant/i],
    ['determinant magnitude two', ['x,y,z', 'x+y,x+z,y+z'], /determinant/i],
    ['unparseable operation', ['x,y,z', 'not-an-operation'], /pars/i],
  ]

  it.each(badSets)('invalidates every site for %s', (_name, ops, message) => {
    const result = analyzeSiteSymmetry(structure(ops, [site('A', 'Si', [0, 0, 0]), site('B', 'O', [0.1, 0.2, 0.3])]))
    expect(result.operationsValid).toBe(false)
    expect(result.operationErrors.join(' ')).toMatch(message)
    expect(result.sites).toHaveLength(2)
    for (const entry of result.sites) {
      expect(entry).toMatchObject({
        stabilizerOrder: 0,
        stabilizerOperations: [],
        literalStabilizerOrder: 0,
        classification: null,
        classificationStatus: 'invalid-operations',
        orbitSize: null,
        multiplicityComparison: 'not-evaluable',
        groupChecks: { closed: false, hasIdentity: false, uniqueRotationalParts: false },
      })
    }
  })

  it('reports malformed non-integer rotations rather than accepting them', () => {
    const result = analyzeSiteSymmetry(structure(['x,y,z', '2x,y,z'], [site('A', 'Si', [0, 0, 0])]))
    expect(result.operationsValid).toBe(false)
    expect(result.operationErrors.length).toBeGreaterThan(0)
  })

  it('keeps a valid C2/c general position confirmed', () => {
    // A general position retains its trivial site group under a valid space group.
    const ops = groupOperations(15)
    expect(checkClosure(ops.map((op) => parseSymop(op)!))).toMatchObject({ closed: true, hasIdentity: true })
    const { sites } = byLabel(structure(ops, [site('general', 'X', [0.123, 0.234, 0.345])]))
    expect(sites.get('general')!.classificationStatus).toBe('confirmed')
  })
})

describe('orientation-free complete-rotational-set classification', () => {
  const cases: Array<[string, number]> = [
    ['1', 1], ['-1', 2], ['2', 3], ['m', 6], ['2/m', 10], ['222', 16], ['mm2', 25], ['mmm', 47],
    ['4', 75], ['-4', 81], ['4/m', 83], ['422', 89], ['4mm', 99], ['-42m', 111], ['4/mmm', 123],
    ['3', 143], ['-3', 147], ['32', 149], ['3m', 156], ['-3m', 162],
    ['6', 168], ['-6', 174], ['6/m', 175], ['622', 177], ['6mm', 183], ['-6m2', 187], ['6/mmm', 191],
    ['23', 195], ['m-3', 200], ['432', 207], ['-43m', 215], ['m-3m', 221],
  ]

  it.each(cases)('classifies representative IT %s (%i) independent of order and orientation', (label, itNumber) => {
    const ops = groupOperations(itNumber).map((op) => parseSymop(op)!)
    expect(classifySitePointGroup(ops)).toBe(label)
    expect(classifySitePointGroup([...ops].reverse())).toBe(label)
    // Conjugate every rotation by the cyclic coordinate permutation. This
    // preserves traces, determinants and orders but changes all matrices.
    const p: number[][] = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]
    const pinv: number[][] = [[0, 1, 0], [0, 0, 1], [1, 0, 0]]
    const conjugate = ops.map((op) => ({
      rot: composeOps(composeOps({ rot: p, trans: [0, 0, 0] }, op), { rot: pinv, trans: [0, 0, 0] }).rot,
      trans: op.trans,
    }))
    expect(classifySitePointGroup(conjugate)).toBe(label)
  })

  it('returns null for an empty set and a closed artificial fivefold group', () => {
    expect(classifySitePointGroup([])).toBeNull()
    const c = Math.cos(2 * Math.PI / 5)
    const s = Math.sin(2 * Math.PI / 5)
    let power: SymOp = { rot: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], trans: [0, 0, 0] }
    const fivefold: SymOp[] = []
    for (let i = 0; i < 5; i++) {
      fivefold.push(power)
      power = composeOps(power, { rot: [[c, -s, 0], [s, c, 0], [0, 0, 1]], trans: [0, 0, 0] })
    }
    expect(classifySitePointGroup(fivefold)).toBeNull()
  })

  it('uses the complete set rather than operation order or a single generator', () => {
    const p2 = parseSymop('-x,-y,z')!
    const m = parseSymop('x,-y,z')!
    const identity = parseSymop('x,y,z')!
    expect(classifySitePointGroup([identity, p2])).toBe('2')
    expect(classifySitePointGroup([identity, m])).toBe('m')
    expect(classifySitePointGroup([p2, m, parseSymop('-x,y,z')!, parseSymop('x,y,z')!])).toBe('mm2')
  })
})

describe('source metadata, multiplicity and method', () => {
  it('preserves source indices, expressions and operation order, keyed by siteIndex', () => {
    const s = structure(['-x,-y,-z', 'x,y,z'], [
      site('duplicate-label', 'A', [0, 0, 0], 1),
      site('duplicate-label', 'B', [0.13, 0.27, 0.39], 99),
    ])
    const result = analyzeSiteSymmetry(s)
    expect(result.sites.map((entry) => entry.siteIndex)).toEqual([0, 1])
    const operations: SiteSymmetryOperation[] = result.sites[0].stabilizerOperations
    expect(operations.map((op) => op.index)).toEqual([0, 1])
    expect(operations.map((op) => op.expression)).toEqual(['-x,-y,-z', 'x,y,z'])
    expect(operations[0].id).toBe(`op1:${opKey(parseSymop('-x,-y,-z')!)}`)
    expect(operations[0].rotation).toEqual([[-1, 0, 0], [0, -1, 0], [0, 0, -1]])
    expect(operations[0].translation).toEqual([0, 0, 0])
    expect(result.sites[1].multiplicityComparison).toBe('differs')
    expect(result.sites[1].classification).toBe('1')
    expect(result.method).toMatch(/modulo integer lattice translations/i)
    expect(result.method).toContain('1e-6')
    expect(result.method).toContain('1e-5')
    expect(result.method).toMatch(/orientation-free/i)
    expect(result.method).toMatch(/not uncertainty estimates/i)
    expect(result).toMatchObject({ valueClass: 'calculated', operationCount: 2, operationErrors: [] })
  })

  it('reports invalid multiplicity as not-evaluable', () => {
    const result = analyzeSiteSymmetry(structure(['bad'], [site('A', 'Si', [0, 0, 0], 2)]))
    expect(result.sites[0].multiplicityComparison).toBe('not-evaluable')
    expect(result.sites[0].orbitSize).toBeNull()
  })
})

describe('bundled curated minerals', () => {
  const curated: Array<[string, string, Record<string, [string | null, number, string?]>]> = [
    ['Quartz', BUNDLED_QUARTZ_CIF, { Si: ['2', 2], O: ['1', 1] }],
    ['Halite', BUNDLED_HALITE_CIF, { Na: ['m-3m', 48], Cl: ['m-3m', 48] }],
    ['Calcite', BUNDLED_CALCITE_CIF, { Ca: ['-3', 6], C: ['32', 6], O: ['2', 2] }],
    ['Beryl', BUNDLED_BERYL_CIF, {
      Be: ['222', 4], Al: ['32', 6, 'rounding-compatible'], Si: ['m', 2], O1: ['m', 2], O2: ['1', 1],
    }],
    ['Rutile', BUNDLED_RUTILE_CIF, { Ti: ['mmm', 8], O: ['mm2', 4] }],
    ['Gypsum', BUNDLED_GYPSUM_CIF, { CA1: ['2', 2], S2: ['2', 2], O3: ['1', 1], O4: ['1', 1], O5: ['1', 1], H6: ['1', 1], H7: ['1', 1] }],
    ['Pyrite', BUNDLED_PYRITE_CIF, { Fe1: ['-3', 6], S2: ['3', 3] }],
    ['Forsterite', BUNDLED_FORSTERITE_CIF, { Mg1: ['-1', 2], Mg2: ['m', 2], Si: ['m', 2], O1: ['m', 2], O2: ['m', 2], O3: ['1', 1] }],
    ['Grossular', BUNDLED_GROSSULAR_CIF, { Ca: ['222', 4], Al: ['-3', 6], Si: ['-4', 4], O: ['1', 1] }],
  ]

  it.each(curated)('%s has the characterized deposited-site groups', (_name, cif, expected) => {
    const parsed = parseCif(cif, _name)
    expect(parsed.report.errors).toEqual([])
    const result = analyzeSiteSymmetry(parsed.structure!)
    expect(result.operationsValid, result.operationErrors.join('; ')).toBe(true)
    for (const entry of result.sites) {
      const [classification, order, status = 'confirmed'] = expected[entry.siteLabel]
      expect(entry, `${_name} ${entry.siteLabel}`).toMatchObject({ classification, stabilizerOrder: order, classificationStatus: status })
      if (_name === 'Beryl' && entry.siteLabel === 'Al') expect(entry.literalStabilizerOrder).toBe(2)
    }
    expect(result.sites.map((entry) => entry.siteLabel).sort()).toEqual(Object.keys(expected).sort())
  })
})
