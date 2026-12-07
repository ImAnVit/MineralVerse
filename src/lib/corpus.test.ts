import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif } from './cif'

const dir = join(__dirname, '__fixtures__/cif')
export const loadFixture = (name: string): string => readFileSync(join(dir, name), 'utf8')

const counts = (atoms: { element: string }[]): Record<string, number> => {
  const m: Record<string, number> = {}
  for (const a of atoms) m[a.element] = (m[a.element] ?? 0) + 1
  return m
}

describe('known defects — reproduced before fixes', () => {
  it('beryl is recognised (Be present, 58 atoms/cell)', () => {
    const r = parseCif(loadFixture('beryl-1010541.cif'), 'beryl')
    expect(r.report.errors).toEqual([])
    expect(r.structure).not.toBeNull()
    expect(r.structure!.atoms.length).toBe(58)
    // Be3Al2Si6O18, Z=2 -> Be6 Al4 Si12 O36 (Wyckoff 4d+6g+12l+24m+12l = 58).
    expect(counts(r.structure!.atoms)).toEqual({ Al: 4, Be: 6, Si: 12, O: 36 })
  })

  it('full-cell rutile is not over-expanded (6 atoms, not 20)', () => {
    const r = parseCif(loadFixture('rutile-fullcell.cif'), 'rutile-fullcell')
    if (r.structure) {
      expect(r.structure.atoms.length).toBe(6)
      expect(counts(r.structure.atoms)).toEqual({ Ti: 2, O: 4 })
      expect(r.report.errors).toEqual([])
    } else {
      expect(r.report.errors.length).toBeGreaterThan(0)
    }
  })
})

describe('corpus characterization — real fixtures (baseline guard)', () => {
  const cases: [string, number, number, Record<string, number>][] = [
    ['quartz-9000775.cif', 154, 3, { Si: 3, O: 6 }],
    ['rutile-9004141.cif', 136, 2, { Ti: 2, O: 4 }],
    ['gypsum-2300258.cif', 15, 4, { Ca: 4, S: 4, O: 24, H: 16 }],
    ['gypsum-I-5000039.cif', 15, 4, { Ca: 4, S: 4, O: 24 }],
    ['calcite-9000965.cif', 167, 6, { Ca: 6, C: 6, O: 18 }],
    ['anorthoclase-9000856.cif', 12, 4, { Al: 16, Si: 16, Na: 4, K: 4, O: 32 }],
    ['halite-9000629.cif', 225, 4, { Na: 4, Cl: 4 }],
    ['grossular-9000439.cif', 230, 8, { Ca: 24, Al: 16, Si: 24, O: 96 }],
  ]
  for (const [file, sg, z, expected] of cases) {
    it(`${file}: SG #${sg}, Z=${z}, ${Object.values(expected).reduce((a, b) => a + b, 0)} atoms`, () => {
      const r = parseCif(loadFixture(file), file)
      expect(r.report.errors).toEqual([])
      const s = r.structure!
      expect(s.spaceGroupNumber).toBe(sg)
      expect(s.z).toBe(z)
      expect(counts(s.atoms)).toEqual(expected)
    })
  }
})

describe('malformed CIFs are rejected', () => {
  const malformed = [
    'synthetic/no-block.cif',
    'synthetic/bad-cell.cif',
    'synthetic/bad-symop.cif',
    'synthetic/missing-coords.cif',
    'synthetic/truncated.cif',
  ]
  for (const file of malformed) {
    it(`${file} rejected with an error`, () => {
      const r = parseCif(loadFixture(file), file)
      expect(r.structure).toBeNull()
      expect(r.report.errors.length).toBeGreaterThan(0)
    })
  }
})