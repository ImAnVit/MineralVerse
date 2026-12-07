import { describe, expect, it } from 'vitest'
import { parseCif } from './cif'
import { geometryStats, buildSupercell } from './crystal'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildForsteriteRecord,
  buildGrossularRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  BUNDLED_PYRITE_CIF,
} from '../data/library'
import type { MineralRecord, Quantity } from '../types/mineral'

// Every numeric quantity that the parser preserved, with a stable path so a
// failing assertion names the field rather than an array index.
interface FlatQuantity {
  path: string
  q: Quantity
}

function flattenReported(structure: MineralRecord['structure']): FlatQuantity[] {
  const out: FlatQuantity[] = []
  const reported = structure.reported
  if (!reported) return out

  const cell = reported.cell
  for (const key of ['a', 'b', 'c', 'alpha', 'beta', 'gamma', 'volume', 'codOriginalVolume'] as const) {
    out.push({ path: `cell.${key}`, q: cell[key] })
  }
  for (const site of structure.sites) {
    const r = site.reported
    if (!r) continue
    out.push({ path: `${site.label}.x`, q: r.fract[0] })
    out.push({ path: `${site.label}.y`, q: r.fract[1] })
    out.push({ path: `${site.label}.z`, q: r.fract[2] })
    out.push({ path: `${site.label}.occupancy`, q: r.occupancy })
    out.push({ path: `${site.label}.uiso`, q: r.uiso })
    r.uij?.forEach((q, i) => out.push({ path: `${site.label}.uij${i}`, q }))
  }
  reported.bonds.forEach((row, i) =>
    out.push({ path: `bonds[${i}] ${row.labels.join('–')}`, q: row.value }),
  )
  reported.angles.forEach((row, i) =>
    out.push({ path: `angles[${i}] ${row.labels.join('–')}`, q: row.value }),
  )
  return out
}

function suBearing(structure: MineralRecord['structure']): FlatQuantity[] {
  return flattenReported(structure).filter((item) => item.q.su !== null)
}

function countByLiteral(items: FlatQuantity[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const { q } of items) {
    const literal = (q.literal ?? '').trim()
    counts.set(literal, (counts.get(literal) ?? 0) + 1)
  }
  return counts
}

describe('P1.21 — reported parenthetical uncertainties are preserved', () => {
  describe('pyrite: all 17 reported e.s.d.s', () => {
    const structure = buildPyriteRecord().structure
    const reported = structure.reported!

    it('keeps the deposited cell literals and scales their e.s.d.s', () => {
      expect(reported.cell.a.literal).toBe('5.419730(29)')
      expect(reported.cell.a.value).toBeCloseTo(5.41973, 10)
      expect(reported.cell.a.su).toBeCloseTo(0.000029, 12)
      expect(reported.cell.a.suKind).toBe('cif_parenthetical')
      expect(reported.cell.b.su).toBeCloseTo(0.000029, 12)
      expect(reported.cell.c.su).toBeCloseTo(0.000029, 12)
      expect(reported.cell.volume.literal).toBe('159.1963(26)')
      expect(reported.cell.volume.su).toBeCloseTo(0.0026, 12)
      // The source states whole degrees for the cubic angles; no e.s.d. exists.
      expect(reported.cell.alpha.literal).toBe('90')
      expect(reported.cell.alpha.su).toBeNull()
      expect(reported.cell.beta.su).toBeNull()
      expect(reported.cell.gamma.su).toBeNull()
      // Pyrite deposits no COD-specific duplicate cell volume.
      expect(reported.cell.codOriginalVolume.status).toBe('missing')
    })

    it('separates the coordinate e.s.d. from the displacement-parameter e.s.d.', () => {
      const s2 = structure.sites.find((s) => s.label === 'S2')!
      const fe1 = structure.sites.find((s) => s.label === 'Fe1')!

      expect(s2.reported!.fract[0].literal).toBe('0.38533(11)')
      expect(s2.reported!.fract[0].su).toBeCloseTo(0.00011, 12)
      // y and z are deposited without a parenthetical: no uncertainty exists.
      expect(s2.reported!.fract[1].literal).toBe('0.38533')
      expect(s2.reported!.fract[1].su).toBeNull()
      expect(s2.reported!.fract[2].su).toBeNull()

      // Uiso is a displacement parameter. It is preserved, but it never
      // becomes a coordinate uncertainty.
      expect(fe1.reported!.uiso.literal).toBe('0.0079(3)')
      expect(fe1.reported!.uiso.su).toBeCloseTo(0.0003, 12)
      expect(s2.reported!.uiso.literal).toBe('0.0097(3)')
      expect(s2.reported!.uiso.su).toBeCloseTo(0.0003, 12)
      expect(fe1.reported!.fract.every((q) => q.su === null)).toBe(true)

      // Pyrite deposits no anisotropic loop.
      expect(fe1.reported!.uij).toBeNull()
      expect(s2.reported!.uij).toBeNull()
    })

    it('preserves the deposited bond distances with their symmetry codes', () => {
      expect(reported.bonds).toHaveLength(10)
      expect(reported.bonds[0].labels).toEqual(['Fe1', 'S2'])
      expect(reported.bonds[0].symmetry).toEqual(['1_555', '4_455'])
      expect(reported.bonds[0].value.literal).toBe('2.26580(16)')
      expect(reported.bonds[0].value.su).toBeCloseTo(0.00016, 12)

      const ss = reported.bonds.find((row) => row.labels.join('–') === 'S2–S2')!
      expect(ss.value.literal).toBe('2.1528(7)')
      expect(ss.value.su).toBeCloseTo(0.0007, 12)
      expect(ss.symmetry).toEqual(['1_555', '13_666'])
    })

    it('counts exactly 17 reported parenthetical fields and no invented ones', () => {
      const withSu = suBearing(structure)
      expect(withSu).toHaveLength(17)
      expect(Object.fromEntries(countByLiteral(withSu))).toEqual({
        '5.419730(29)': 3,
        '159.1963(26)': 1,
        '0.38533(11)': 1,
        '0.0079(3)': 1,
        '0.0097(3)': 1,
        '2.26580(16)': 7,
        '2.2658(5)': 2,
        '2.1528(7)': 1,
      })
      // Every e.s.d. is source parenthetical notation, not a derived statistic.
      expect(withSu.every((item) => item.q.suKind === 'cif_parenthetical')).toBe(true)
    })

    it('keeps reported geometry distinct from the calculated geometry', () => {
      const s = structure
      const cell = buildSupercell(s.atoms, s.lattice, [1, 1, 1], true)
      const stats = geometryStats(cell.atoms, cell.bonds)
      const ss = stats.bondStats.find((b) => b.pair === 'S–S')!
      // The depositor reported 2.1528(7); the app's geometric criterion finds
      // 2.1529 Å. They are separate values from separate procedures.
      expect(ss.mean).toBeCloseTo(2.1529, 4)
      const reportedSs = reported.bonds.find((row) => row.labels.join('–') === 'S2–S2')!
      expect(reportedSs.value.value).toBeCloseTo(2.1528, 4)
      expect(reportedSs.value.value).not.toBe(ss.mean)
    })

    it('is reconstructed identically when the stored CIF is reparsed', () => {
      const reparsed = parseCif(BUNDLED_PYRITE_CIF, 'pyrite.cif').structure!
      expect(flattenReported(reparsed).map((item) => [item.path, item.q.literal, item.q.su])).toEqual(
        flattenReported(structure).map((item) => [item.path, item.q.literal, item.q.su]),
      )
    })
  })

  describe('gypsum: the complete deposited set', () => {
    const structure = buildGypsumRecord().structure
    const reported = structure.reported!

    it('preserves the cell block including the COD original volume', () => {
      expect(reported.cell.a.literal).toBe('6.28689(13)')
      expect(reported.cell.a.su).toBeCloseTo(0.00013, 12)
      expect(reported.cell.b.su).toBeCloseTo(0.0004, 12)
      expect(reported.cell.c.su).toBeCloseTo(0.00014, 12)
      expect(reported.cell.beta.literal).toBe('127.4304(8)')
      expect(reported.cell.beta.su).toBeCloseTo(0.0008, 12)
      expect(reported.cell.volume.literal).toBe('495.95(2)')
      expect(reported.cell.volume.su).toBeCloseTo(0.02, 12)
      expect(reported.cell.codOriginalVolume.literal).toBe('495.948(19)')
      expect(reported.cell.codOriginalVolume.su).toBeCloseTo(0.019, 12)
      expect(reported.cell.alpha.su).toBeNull()
      expect(reported.cell.gamma.su).toBeNull()
    })

    it('preserves 17 coordinate e.s.d.s and keeps Uiso separate', () => {
      const coords = structure.sites
        .flatMap((s) => s.reported!.fract)
        .filter((q) => q.su !== null)
      expect(coords).toHaveLength(17)

      const ca = structure.sites.find((s) => s.label === 'CA1')!
      expect(ca.reported!.fract[1].literal).toBe('0.07854(27)')
      expect(ca.reported!.fract[1].su).toBeCloseTo(0.00027, 12)
      expect(ca.reported!.fract[0].literal).toBe('0.5')
      expect(ca.reported!.fract[0].su).toBeNull()

      // Uani sites carry a Uiso equivalent without a parenthetical.
      expect(ca.reported!.uiso.literal).toBe('0.0092')
      expect(ca.reported!.uiso.su).toBeNull()
    })

    it('preserves all 38 anisotropic Uij e.s.d.s with a null (not zero) displacement value', () => {
      const uij = structure.sites.flatMap((s) => s.reported!.uij ?? [])
      expect(uij).toHaveLength(42)
      const withSu = uij.filter((q) => q.su !== null)
      expect(withSu).toHaveLength(38)
      // 0.0 off-diagonal terms are digits, not uncertainties: su stays null.
      expect(uij.filter((q) => q.su === null).every((q) => q.value === 0)).toBe(true)

      const ca = structure.sites.find((s) => s.label === 'CA1')!
      expect(ca.reported!.uij![0].literal).toBe('0.0136(20)')
      expect(ca.reported!.uij![0].su).toBeCloseTo(0.002, 12)
      // U11, U22, U33, U12, U13, U23 — the same order as CifSite.uij.
      expect(ca.reported!.uij![2].literal).toBe('0.0086(19)')
      expect(ca.reported!.uij![3].literal).toBe('0.0')
      expect(ca.reported!.uij![3].su).toBeNull()
    })

    it('preserves all 40 reported bond distances', () => {
      expect(reported.bonds).toHaveLength(40)
      expect(reported.bonds.every((row) => row.value.su !== null)).toBe(true)
      const so = reported.bonds.find(
        (row) => row.labels.join('–') === 'S2–O3' && row.value.literal === '1.474(4)',
      )!
      expect(so.value.su).toBeCloseTo(0.004, 12)
      const soss = reported.bonds.find(
        (row) => row.labels.join('–') === 'CA1–S2' && row.value.literal === '3.14350(8)',
      )!
      expect(soss.value.su).toBeCloseTo(0.00008, 12)
      // The deposited symmetry codes are kept verbatim.
      expect(soss.symmetry).toEqual(['.', '1_555'])
    })

    it('preserves all 69 reported bond angles including the near-linear 179.3442(28)°', () => {
      expect(reported.angles).toHaveLength(69)
      expect(reported.angles.every((row) => row.value.su !== null)).toBe(true)
      const linear = reported.angles.find((row) => row.value.literal === '179.3442(28)')!
      expect(linear.labels).toEqual(['S2', 'CA1', 'S2'])
      expect(linear.value.value).toBeCloseTo(179.3442, 6)
      expect(linear.value.su).toBeCloseTo(0.0028, 12)
      expect(linear.symmetry).toEqual(['1_555', '.', '1_655'])
    })

    it('totals 170 numeric parenthetical fields with the full breakdown', () => {
      const withSu = suBearing(structure)
      expect(withSu).toHaveLength(170)

      const breakdown = {
        cellParameters: withSu.filter((i) => i.path.startsWith('cell.') && i.path !== 'cell.codOriginalVolume').length,
        codOriginalVolume: withSu.filter((i) => i.path === 'cell.codOriginalVolume').length,
        coordinates: withSu.filter((i) => /\.(x|y|z)$/.test(i.path)).length,
        uij: withSu.filter((i) => /\.uij[0-5]$/.test(i.path)).length,
        bonds: withSu.filter((i) => i.path.startsWith('bonds[')).length,
        angles: withSu.filter((i) => i.path.startsWith('angles[')).length,
      }
      expect(breakdown).toEqual({
        cellParameters: 5,
        codOriginalVolume: 1,
        coordinates: 17,
        uij: 38,
        bonds: 40,
        angles: 69,
      })
      expect(breakdown.cellParameters + breakdown.codOriginalVolume + breakdown.coordinates +
        breakdown.uij + breakdown.bonds + breakdown.angles).toBe(170)
    })
  })

  describe('the other seven bundled minerals', () => {
    const records = {
      quartz: buildQuartzRecord(),
      halite: buildHaliteRecord(),
      calcite: buildCalciteRecord(),
      beryl: buildBerylRecord(),
      rutile: buildRutileRecord(),
      forsterite: buildForsteriteRecord(),
      grossular: buildGrossularRecord(),
    }

    for (const [name, record] of Object.entries(records)) {
      it(`${name}: reports no e.s.d. anywhere — null, never zero`, () => {
        const structure = record.structure
        expect(structure.reported).toBeDefined()
        const flat = flattenReported(structure)
        // The deposition still carries values; only the uncertainties are absent.
        expect(flat.some((item) => item.q.status === 'present')).toBe(true)
        for (const item of flat) {
          expect(item.q.su, item.path).toBeNull()
          expect(item.q.su, item.path).not.toBe(0)
        }
        expect(structure.reported!.bonds).toEqual([])
        expect(structure.reported!.angles).toEqual([])
      })
    }
  })
})