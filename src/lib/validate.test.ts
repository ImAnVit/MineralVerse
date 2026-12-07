import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif } from './cif'
import { parseSymop, resolveSpaceGroup } from './symmetry'
import {
  cellContents,
  densityFromContents,
  minInteratomicDistance,
  validateConsistency,
  type ConsistencyInput,
} from './validate'
import type { Lattice, UnitCellAtom } from '../types/mineral'

const dir = join(__dirname, '__fixtures__/cif')
const loadFixture = (name: string): string => readFileSync(join(dir, name), 'utf8')

const REAL = [
  'quartz-9000775.cif',
  'rutile-9004141.cif',
  'beryl-1010541.cif',
  'gypsum-2300258.cif',
  'gypsum-I-5000039.cif',
  'calcite-9000965.cif',
  'anorthoclase-9000856.cif',
  'halite-9000629.cif',
]

function inputFromCif(file: string, formulaSum: string): ConsistencyInput {
  const r = parseCif(loadFixture(file), file)
  const s = r.structure!
  return {
    lattice: s.lattice,
    volume: s.volume,
    z: s.z,
    formulaSum,
    atoms: s.atoms,
    sites: s.sites,
    ops: s.symmetryOperations.map((e) => parseSymop(e)!),
    resolved: resolveSpaceGroup({ itNumber: s.spaceGroupNumber, hm: s.spaceGroupName, hall: null }),
    hmRaw: s.spaceGroupName,
    densityDiffraction: s.densityDiffraction,
    densityMeasured: s.densityMeasured,
  }
}

describe('occupancy-weighted cell contents', () => {
  it('anorthoclase contents are Al4 Si12 (not the raw Al16 Si16)', () => {
    const r = parseCif(loadFixture('anorthoclase-9000856.cif'), 'anorthoclase')
    const c = cellContents(r.structure!.atoms)
    const get = (el: string) => c.find((x) => x.element === el)?.count ?? 0
    expect(get('Al')).toBeCloseTo(4, 2)
    expect(get('Si')).toBeCloseTo(12, 2)
    expect(get('Na')).toBeCloseTo(2.668, 2)
    expect(get('K')).toBeCloseTo(1.332, 2)
    expect(get('O')).toBeCloseTo(32, 2)
  })
})

describe('density from actual cell contents', () => {
  it('matches the reported density for quartz, rutile and halite', () => {
    const cases: [string, number][] = [
      ['quartz-9000775.cif', 2.646],
      ['rutile-9004141.cif', 4.25],
      ['halite-9000629.cif', 2.394],
    ]
    for (const [file, reported] of cases) {
      const r = parseCif(loadFixture(file), file)
      const s = r.structure!
      const rho = densityFromContents(s.atoms, s.volume)
      expect(Math.abs(rho - reported) / reported, file).toBeLessThan(0.02)
    }
  })
})

describe('minimum interatomic distance (periodic minimum image)', () => {
  it('detects the 0.4 Å Na–Na clash', () => {
    const lattice: Lattice = { a: 4, b: 4, c: 4, alpha: 90, beta: 90, gamma: 90 }
    const atoms: UnitCellAtom[] = [
      { id: 0, element: 'Na', label: 'Na1', fract: [0, 0, 0], siteIndex: 0, occupancy: 1 },
      { id: 1, element: 'Na', label: 'Na2', fract: [0.1, 0, 0], siteIndex: 1, occupancy: 1 },
    ]
    const m = minInteratomicDistance(atoms, lattice)
    expect(m.distance).toBeCloseTo(0.4, 6)
  })
})

describe('validateConsistency (direct)', () => {
  it('accepts a consistent quartz cell and rejects a perturbed Z', () => {
    const input = inputFromCif('quartz-9000775.cif', 'O2 Si')
    expect(validateConsistency(input).errors).toEqual([])
    expect(validateConsistency({ ...input, z: 4 }).errors.length).toBeGreaterThan(0)
  })
})

describe('end-to-end: inconsistent CIFs are rejected', () => {
  it('full-cell rutile ends at 6 atoms and passes validation', () => {
    const r = parseCif(loadFixture('rutile-fullcell.cif'), 'rutile-fullcell')
    expect(r.structure).not.toBeNull()
    expect(r.structure!.atoms.length).toBe(6)
    expect(r.report.errors).toEqual([])
  })
  it('genuinely inconsistent Z is rejected', () => {
    const r = parseCif(loadFixture('synthetic/z-mismatch.cif'), 'z-mismatch')
    expect(r.structure).toBeNull()
    expect(r.report.errors.join(' ')).toMatch(/Z|contents|formula/i)
  })
  const bad = [
    'synthetic/density-mismatch.cif',
    'synthetic/formula-mismatch.cif',
    'synthetic/sg-mismatch.cif',
    'synthetic/incomplete-symops.cif',
    'synthetic/clash.cif',
  ]
  for (const file of bad) {
    it(`${file} is rejected with an error`, () => {
      const r = parseCif(loadFixture(file), file)
      expect(r.structure).toBeNull()
      expect(r.report.errors.length).toBeGreaterThan(0)
    })
  }
})

describe('end-to-end: real fixtures are accepted', () => {
  for (const file of REAL) {
    it(`${file} validates without errors`, () => {
      const r = parseCif(loadFixture(file), file)
      expect(r.report.errors).toEqual([])
      expect(r.structure).not.toBeNull()
    })
  }
  it('gypsum-I warns about unlocated hydrogen but is not rejected', () => {
    const r = parseCif(loadFixture('gypsum-I-5000039.cif'), 'gypsum-I')
    expect(r.report.errors).toEqual([])
    expect(r.report.warnings.join(' ')).toMatch(/[Hh]ydrogen/)
  })
})