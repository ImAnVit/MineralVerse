import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { parseCif } from '../lib/cif'
import { buildSupercell, densityFromCell, findPolyhedra, geometryStats } from '../lib/crystal'
import { canonicalFormula, molarMass, parseFormula } from '../lib/chemistry'
import { referenceById } from './references'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  BUNDLED_GYPSUM_CIF,
} from './library'
import { GYPSUM_ACCENT, GYPSUM_PROPERTIES } from './gypsum'
import { PLANNED_MINERALS } from './quartz'
import type { MineralRecord } from '../types/mineral'

const FIXTURES = join(__dirname, '../lib/__fixtures__/cif')
const FIXTURE = join(FIXTURES, 'gypsum-2300258.cif')
const OTHER_FIXTURE = join(FIXTURES, 'gypsum-I-5000039.cif')
// Independently computed from the downloaded COD bytes with sha256sum, not from the app.
const GYPSUM_SHA = '7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b'
const OTHER_SHA = '459cb8143bdc98a2ff26d07cdfdc7e558592b4cd0a2d33cc741c993767307d39'
const NOT_REPORTED = 'Not reported in the COD 2300258 source file.'

describe('the bundled gypsum CIF', () => {
  it('is byte-identical to COD fixture 2300258', () => {
    expect(BUNDLED_GYPSUM_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_GYPSUM_CIF)).toBe(GYPSUM_SHA)
    expect(buildGypsumRecord().structure.provenance.sha256).toBe(GYPSUM_SHA)
  })

  it('is the Henry neutron determination, not the Cole & Lancucki I2/c entry', () => {
    expect(BUNDLED_GYPSUM_CIF).toContain('data_2300258')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('5000039')
    expect(BUNDLED_GYPSUM_CIF).not.toBe(readFileSync(OTHER_FIXTURE, 'utf8'))
    expect(BUNDLED_GYPSUM_CIF).toContain('_atom_site_aniso_U_11')
    expect(BUNDLED_GYPSUM_CIF).toContain('_cell_measurement_temperature')
  })

  it('keeps the COD revision, the IUCr origin and the attribution licence', () => {
    expect(BUNDLED_GYPSUM_CIF).toContain('#$Revision: 176809')
    expect(BUNDLED_GYPSUM_CIF).toContain('#$Date: 2016-02-21')
    expect(BUNDLED_GYPSUM_CIF).toContain('IUCr Journals')
    const p = buildGypsumRecord().structure.provenance
    expect(p.license).toBe(
      'The file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained.',
    )
    expect(p.retrieved).toBe('2016-02-21')
  })
})

describe('the gypsum structure is the Henry, Weller & Wilson (2009) determination', () => {
  const s = buildGypsumRecord().structure

  it('reports the experimental monoclinic cell and the reported volume', () => {
    expect(s.lattice).toEqual({ a: 6.28689, b: 15.2131, c: 6.52996, alpha: 90, beta: 127.4304, gamma: 90 })
    // The CIF reports 495.95(2); the value computed from the cell is 495.94676.
    expect(s.volume).toBe(495.95)
    expect(s.z).toBe(4)
  })

  it('reports C 1 2/c 1 (#15), monoclinic, with the eight listed operations verbatim', () => {
    expect(s.spaceGroupName).toBe('C 1 2/c 1')
    expect(s.spaceGroupNumber).toBe(15)
    expect(s.crystalSystem).toBe('monoclinic')
    expect(s.symmetryOperations).toEqual([
      '+x,+y,+z',
      '-x,+y,-z+1/2',
      '-x,-y,-z',
      '+x,-y,+z+1/2',
      '+x+1/2,+y+1/2,+z',
      '-x+1/2,+y+1/2,-z+1/2',
      '-x+1/2,-y+1/2,-z',
      '+x+1/2,-y+1/2,+z+1/2',
    ])
    expect(BUNDLED_GYPSUM_CIF).toContain("_symmetry_space_group_name_Hall  '-C 2yc'")
  })

  it('keeps all seven reported sites verbatim, including both hydrogen sites', () => {
    expect(s.sites.map((x) => [x.label, x.element, x.fract, x.occupancy, x.multiplicity, x.wyckoff])).toEqual([
      ['CA1', 'Ca', [0.5, 0.07854, 0.75], 1, 4, null],
      ['S2', 'S', [0, 0.0774, 0.75], 1, 4, null],
      ['O3', 'O', [0.0353, 0.13257, 0.5871], 1, 8, null],
      ['O4', 'O', [0.2426, 0.02279, 0.9101], 1, 8, null],
      ['O5', 'O', [0.6191, 0.18253, 0.0763], 1, 8, null],
      ['H6', 'H', [0.7512, 0.1602, 0.2578], 1, 8, null],
      ['H7', 'H', [0.5936, 0.24203, 0.0872], 1, 8, null],
    ])
  })

  it('round-trips the anisotropic displacement parameters of all seven sites', () => {
    // Stored as [U11, U22, U33, U12, U13, U23], exactly as refined.
    expect(s.sites.map((x) => x.uij)).toEqual([
      [0.0136, 0.0132, 0.0086, 0, 0.0108, 0],
      [0.0031, 0.0092, 0.0127, 0, 0.0037, 0],
      [0.0097, 0.0214, 0.0133, 0.0002, 0.0079, 0.0075],
      [0.0056, 0.0221, 0.0161, 0.0038, 0.006, 0.0064],
      [0.0222, 0.025, 0.0128, 0.0066, 0.0071, 0.0018],
      [0.0324, 0.0396, 0.0104, 0.0008, 0.0017, 0.0024],
      [0.0396, 0.0381, 0.0381, 0, 0.0186, -0.0099],
    ])
    expect(s.sites.every((x) => x.uij !== null)).toBe(true)
  })

  it('expands to 48 atoms with all 16 hydrogens located', () => {
    const counts: Record<string, number> = {}
    for (const a of s.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1
    expect(s.atoms.length).toBe(48)
    expect(counts).toEqual({ Ca: 4, S: 4, O: 24, H: 16 })
    // Z x CaSO4.2H2O: the located contents agree with the reported formula.
    expect(counts.Ca).toBe(s.z! * 1)
    expect(counts.S).toBe(s.z! * 1)
    expect(counts.O).toBe(s.z! * 6)
    expect(counts.H).toBe(s.z! * 4)
    expect(BUNDLED_GYPSUM_CIF).toContain('_atom_type_number_in_cell')
  })

  it('reports no density and no refinement conditions, because the file carries neither tag', () => {
    expect(s.densityDiffraction).toBeNull()
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBeNull()
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_diffrn_')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_exptl_crystal_density')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_refine_ls_R_factor')
    // The 300 K measurement temperature is present but is not a _diffrn_ambient_ tag.
    expect(BUNDLED_GYPSUM_CIF).toContain('_cell_measurement_temperature    300')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_diffrn_ambient_temperature')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_diffrn_ambient_pressure')
  })

  it('does not read the common mineral name, which the parser does not support', () => {
    expect(BUNDLED_GYPSUM_CIF).toContain('_chemical_name_common            Gypsum')
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_chemical_name_mineral')
    expect(parseCif(BUNDLED_GYPSUM_CIF, 'gypsum').meta.mineralName).toBeNull()
  })

  it('preserves rawCif and passes validation without errors or warnings', () => {
    expect(s.rawCif).toBe(BUNDLED_GYPSUM_CIF)
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
  })
})

describe('gypsum provenance overrides the classifier and discloses every limitation', () => {
  it('overrides unknown to experimental, and says so', () => {
    // The file has no diffraction tag the classifier recognises, so it returns unknown.
    expect(parseCif(BUNDLED_GYPSUM_CIF, 'gypsum').structure!.provenance.kind).toBe('unknown')
    const p = buildGypsumRecord().structure.provenance
    expect(p.kind).toBe('experimental')
    expect(p.detail).toMatch(/classif/i)
    expect(p.detail).toMatch(/unknown/)
    expect(p.detail).toMatch(/neutron powder diffraction/i)
    expect(p.detail).toMatch(/Rietveld/i)
  })

  it('attributes the determination to COD 2300258 and IUCr Journals', () => {
    const p = buildGypsumRecord().structure.provenance
    expect(p.source).toBe('COD 2300258 · IUCr Journals')
    expect(p.referenceId).toBe('henry2009')
    expect(p.sourceId).toBe('2300258')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/2300258.html')
    expect(p.fileName).toBe('gypsum.cif')
    expect(p.detail).toMatch(/Henry/)
    expect(p.detail).toMatch(/Weller/)
    expect(p.detail).toMatch(/Wilson/)
    expect(p.detail).toMatch(/2009/)
    expect(p.detail).toMatch(/176809/)
    expect(p.detail).toMatch(/C 1 2\/c 1|C2\/c/)
  })

  it('discloses the unread 300 K tag and the absent pressure', () => {
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toMatch(/_cell_measurement_temperature/)
    expect(detail).toMatch(/300/)
    expect(detail).toMatch(/_diffrn_ambient_temperature/)
    expect(detail).toMatch(/conditions/)
    expect(detail).toMatch(/null/)
    expect(detail).toMatch(/pressure/i)
  })

  it('discloses that the common mineral name is not read', () => {
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toMatch(/_chemical_name_common/)
    expect(detail).toMatch(/_chemical_name_mineral/)
    expect(detail).toMatch(/mineralName/)
  })

  it('discloses that the density is derived, not reported', () => {
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toMatch(/2\.30576/)
    expect(detail).toMatch(/derived/i)
    expect(detail).toMatch(/not a reported measurement/i)
  })

  it('discloses the canonicalizer limitation instead of presenting CaH4SO6 as the mineral formula', () => {
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toMatch(/CaH4SO6/)
    expect(detail).toMatch(/_chemical_formula_sum/)
    expect(detail).toMatch(/_chemical_formula_moiety/)
    expect(detail).toMatch(/CaSO4·2H2O/)
  })

  it('does not claim a sample origin or independent publisher verification', () => {
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_chemical_compound_source')
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toMatch(/publisher/i)
    expect(detail).toMatch(/not (been )?(independently )?(resolved|verified)/i)
  })
})

describe('the gypsum formula is the conventional mineral formula', () => {
  it('uses CaSO4·2H2O from the moiety tag, not the canonicalized sum', () => {
    const r = buildGypsumRecord()
    expect(r.formula).toBe('CaSO4·2H2O')
    expect(r.formula).not.toBe('CaH4SO6')
    const parsed = parseCif(BUNDLED_GYPSUM_CIF, 'gypsum')
    expect(parsed.meta.formulaSum).toBe('Ca H4 O6 S')
    expect(canonicalFormula(parsed.meta.formulaSum!.replace(/\s+/g, ''))).toBe('CaH4SO6')
    expect(BUNDLED_GYPSUM_CIF).toContain('_chemical_formula_moiety         CaSO4.2H2O')
  })

  it('parses to the same composition the cell actually contains', () => {
    const parts = parseFormula(buildGypsumRecord().formula)
    expect(parts).toEqual([
      { element: 'Ca', count: 1 },
      { element: 'S', count: 1 },
      { element: 'O', count: 6 },
      { element: 'H', count: 4 },
    ])
    expect(molarMass('CaSO4·2H2O')).toBeCloseTo(172.164, 6)
    expect(molarMass('CaSO4·2H2O')).toBeCloseTo(molarMass('CaH4SO6'), 9)
  })

  it('derives 2.30576 g/cm³ from Z, the formula and the reported cell volume', () => {
    const s = buildGypsumRecord().structure
    const rho = densityFromCell(s.z!, molarMass('CaSO4·2H2O'), s.volume)
    expect(rho.toFixed(5)).toBe('2.30576')
    expect(GYPSUM_PROPERTIES.density.value).toContain('2.30576')
  })
})

describe('gypsum reproduces the published geometry, with one disclosed deviation', () => {
  const s = buildGypsumRecord().structure
  const sc = buildSupercell(s.atoms, s.lattice, [1, 1, 1], true)
  const core = sc.atoms.filter((a) => !a.boundary)
  const stats = geometryStats(sc.atoms, sc.bonds)
  const bond = (pair: string) => stats.bondStats.find((b) => b.pair === pair)!
  const angle = (label: string) => stats.angleStats.find((a) => a.label === label)!

  it('keeps the 1×1×1 cell size: 84 atoms, 48 core, 103 bonds', () => {
    expect(sc.atoms.length).toBe(84)
    expect(core.length).toBe(48)
    expect(sc.bonds.length).toBe(103)
  })

  it('matches the published Ca–O distances of the CaO8 environment', () => {
    const ca = bond('Ca–O')
    expect(ca.count).toBe(48)
    const coreKeys = new Set(core.map((a) => a.key))
    const centre = findPolyhedra(sc.atoms, sc.bonds).find(
      (p) => p.element === 'Ca' && coreKeys.has(p.centerKey),
    )!
    const distinct = [...new Set(
      centre.vertices
        .map((v) => Math.hypot(v[0] - centre.center[0], v[1] - centre.center[1], v[2] - centre.center[2]))
        .map((d) => Number(d.toFixed(5))),
    )].sort((a, b) => a - b)
    expect(distinct).toEqual([2.35697, 2.37992, 2.54706, 2.56217])
    // Published: 2.3571(34), 2.380(4), 2.5468(22), 2.5622(27).
    const published: [number, number][] = [[2.3571, 0.0034], [2.38, 0.004], [2.5468, 0.0022], [2.5622, 0.0027]]
    for (let i = 0; i < published.length; i++) {
      expect(Math.abs(distinct[i] - published[i][0]), `Ca–O ${published[i][0]}`).toBeLessThanOrEqual(published[i][1])
    }
    expect(ca.min).toBeCloseTo(2.35697, 4)
    expect(ca.max).toBeCloseTo(2.56217, 4)
  })

  it('matches the published sulfate S–O distances', () => {
    const so = bond('O–S')
    expect(so.count).toBe(20)
    // Published S–O3 1.474(4) and S–O4 1.473(4).
    expect(Math.abs(so.max - 1.474)).toBeLessThanOrEqual(0.004)
    expect(Math.abs(so.min - 1.473)).toBeLessThanOrEqual(0.004)
    expect(so.min).toBeCloseTo(1.47347, 4)
    expect(so.max).toBeCloseTo(1.47383, 4)
  })

  it('matches the published water O–H distances and H–O–H angle', () => {
    const ho = bond('H–O')
    expect(ho.count).toBe(16)
    // Published O5–H6 1.007(6), O5–H7 0.929(7), H6–O5–H7 107.2(5).
    expect(Math.abs(ho.max - 1.007)).toBeLessThanOrEqual(0.006)
    expect(Math.abs(ho.min - 0.929)).toBeLessThanOrEqual(0.007)
    const hoh = angle('H–O–H')
    expect(hoh.count).toBe(8)
    expect(Math.abs(hoh.mean - 107.2)).toBeLessThanOrEqual(0.5)
    expect(hoh.mean).toBeCloseTo(107.2026, 3)
  })

  it('matches the published O–S–O tetrahedral angles', () => {
    const oso = angle('O–S–O')
    // Published 106.74(11), 110.5(4), 110.74(12), 111.4(4).
    expect(Math.abs(oso.min - 106.74)).toBeLessThanOrEqual(0.11)
    expect(Math.abs(oso.max - 111.4)).toBeLessThanOrEqual(0.4)
    expect(oso.min).toBeCloseTo(106.7484, 3)
    expect(oso.max).toBeCloseTo(111.3578, 3)
  })

  it('matches the published Ca–S and Ca–Ca contacts', () => {
    const cas = bond('Ca–S')
    expect(cas.count).toBe(12)
    expect(Math.abs(cas.mean - 3.1435)).toBeLessThanOrEqual(0.00008)
    const caca = bond('Ca–Ca')
    expect(Math.abs(caca.mean - 4.046)).toBeLessThanOrEqual(0.005)
    expect(Math.abs(angle('Ca–O–Ca').mean - 111.14)).toBeLessThanOrEqual(0.1)
  })

  it('matches the published bridging and water angles at their extremes', () => {
    // Each pair is (published value, standard uncertainty) from the source table.
    const cases: [string, number, number, number, number][] = [
      ['Ca–O–S', 98.71, 0.16, 149.18, 0.14],
      ['Ca–S–O', 53.06, 0.09, 127.4, 0.19],
      ['O–Ca–O', 55.15, 0.07, 160.09, 0.08],
      ['Ca–O–H', 114.54, 0.31, 137.8, 0.4],
    ]
    for (const [label, lo, loSu, hi, hiSu] of cases) {
      const a = angle(label)
      expect(Math.abs(a.min - lo), `${label} min`).toBeLessThanOrEqual(loSu)
      expect(Math.abs(a.max - hi), `${label} max`).toBeLessThanOrEqual(hiSu)
    }
  })

  it('documents the one angle that falls outside its published uncertainty', () => {
    // Published S2–CA1–S2 and CA1–S2–CA1 are both 179.3442(28)°. The deposited
    // coordinates are rounded to four and five decimals, and a near-linear angle
    // amplifies that rounding: the app computes 179.3678°, about 8 s.u. away.
    // The deviation is recorded, not absorbed by widening the tolerance.
    const published = 179.3442
    const su = 0.0028
    for (const label of ['S–Ca–S', 'Ca–S–Ca']) {
      const a = angle(label)
      expect(a.count).toBe(4)
      expect(a.mean).toBeCloseTo(179.3677848, 6)
      expect(Math.abs(a.mean - published), label).toBeGreaterThan(su)
      expect(Math.abs(a.mean - published), label).toBeLessThan(0.03)
    }
    const detail = buildGypsumRecord().structure.provenance.detail!
    expect(detail).toContain('179.3442(28)')
    expect(detail).toContain('179.3678')
    expect(detail).toMatch(/standard uncertainties/)
  })

  it('gives four CaO8 and four SO4 core polyhedra and nothing else', () => {
    const coreKeys = new Set(core.map((a) => a.key))
    const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
    const tally: Record<string, number> = {}
    for (const p of poly) {
      const k = `${p.element}${p.vertices.length}`
      tally[k] = (tally[k] ?? 0) + 1
      for (const v of p.vertices) {
        const hit = sc.atoms.find(
          (a) => Math.hypot(a.cart[0] - v[0], a.cart[1] - v[1], a.cart[2] - v[2]) < 1e-9,
        )
        expect(hit?.element).toBe('O')
      }
    }
    expect(tally).toStrictEqual({ Ca8: 4, S4: 4 })
    expect(core.filter((a) => a.element === 'H').length).toBe(16)
  })
})

describe('curated gypsum properties invent nothing', () => {
  const p = GYPSUM_PROPERTIES

  it('labels the derived density calculated and never a measurement', () => {
    expect(p.density.provenance.kind).toBe('calculated')
    expect(p.density.value).toContain('2.30576')
    expect(p.density.value).toContain('calculated')
    expect(p.density.value).not.toMatch(/measured density/i)
    expect(p.density.note).toMatch(/not a reported measurement/i)
    expect(p.density.note).toMatch(/_exptl_crystal_density/)
    expect(p.density.note).toContain('495.95')
    expect(p.density.note).toContain('Z = 4')
  })

  it('leaves every property the source does not report explicitly unavailable', () => {
    for (const missing of [
      p.hardness, p.luster, p.streak, p.fracture, p.cleavage, p.tenacity,
      p.diaphaneity, p.piezoelectric, p.meltingPoint, p.phaseTransition,
    ]) {
      expect(missing.value, missing.label).toBe(NOT_REPORTED)
      expect(missing.provenance.kind, missing.label).toBe('unknown')
      expect(missing.provenance.referenceId, missing.label).toBe('henry2009')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('carries no optical data and no oxidation states', () => {
    expect(p.optical).toEqual([])
    expect(p.oxidationStates).toEqual([])
    // The curated source has no oxidation-number column; the I2/c fixture does,
    // and its values are deliberately not borrowed.
    expect(BUNDLED_GYPSUM_CIF).not.toContain('_atom_type_oxidation_number')
    expect(readFileSync(OTHER_FIXTURE, 'utf8')).toContain('_atom_type_oxidation_number')
    expect(JSON.stringify(p)).not.toContain('S6+')
  })

  it('never cites a handbook entry, because none was consulted for gypsum', () => {
    const text = JSON.stringify(p)
    expect(text).not.toMatch(/handbook/i)
    expect(text).not.toContain('hom-')
    const values = [
      p.hardness, p.density, p.luster, p.streak, p.fracture, p.cleavage, p.tenacity,
      p.diaphaneity, p.piezoelectric, p.meltingPoint, p.phaseTransition, p.bonding,
    ]
    for (const v of values) {
      expect(v.provenance.referenceId).toBeDefined()
      expect(referenceById(v.provenance.referenceId!)).toBeDefined()
    }
  })

  it('does not borrow the measured density or cell of the I2/c determination', () => {
    const text = JSON.stringify(p)
    expect(text).not.toContain('2.31')
    expect(text).not.toContain('494.4')
    expect(text).not.toContain('118.6')
  })
})

describe('gypsum identity is distinct from the other five bundled minerals', () => {
  it('uses its own id, name, formula and accent', () => {
    const r = buildGypsumRecord()
    expect(r.id).toBe('gypsum')
    expect(r.name).toBe('Gypsum')
    expect(r.formula).toBe('CaSO4·2H2O')
    expect(r.accent).toBe(GYPSUM_ACCENT)
    expect(r.bundled).toBe(true)
    expect(r.schemaVersion).toBe('1.0.0')
    expect(r.properties).toBe(GYPSUM_PROPERTIES)
    expect(r.raman).toBeNull()
    // No encyclopedic source was curated, so the block is absent rather than a
    // shell of empty strings; GeologyTab already renders that state.
    expect(r.geology).toBeNull()
  })

  it('keeps six distinct ids, accents and structure sources', () => {
    const all = [
      buildGypsumRecord(), buildQuartzRecord(), buildHaliteRecord(),
      buildCalciteRecord(), buildBerylRecord(), buildRutileRecord(),
    ]
    expect(new Set(all.map((m) => m.id)).size).toBe(6)
    expect(new Set(all.map((m) => m.accent)).size).toBe(6)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(6)
  })

  it('leaves the other five curated records unchanged', () => {
    const unchanged: [MineralRecord, string, string, string, string, string][] = [
      [buildQuartzRecord(), 'quartz-alpha', 'α-Quartz', 'SiO2', '#7dd3fc', '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'],
      [buildHaliteRecord(), 'halite', 'Halite', 'NaCl', '#fca5a5', '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61'],
      [buildCalciteRecord(), 'calcite', 'Calcite', 'CaCO3', '#fcd34d', 'c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112'],
      [buildBerylRecord(), 'beryl', 'Beryl', 'Be3Al2Si6O18', '#6ee7b7', 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c'],
      [buildRutileRecord(), 'rutile', 'Rutile', 'TiO2', '#fb923c', 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce'],
    ]
    for (const [r, id, name, formula, accent, sha] of unchanged) {
      expect(r.id).toBe(id)
      expect(r.name).toBe(name)
      expect(r.formula).toBe(formula)
      expect(r.accent).toBe(accent)
      expect(r.structure.provenance.sha256).toBe(sha)
    }
  })
})

describe('the gypsum-I-5000039 fixture is untouched and is not the curated source', () => {
  it('still has its own checksum and its own I2/c determination', async () => {
    const other = readFileSync(OTHER_FIXTURE, 'utf8')
    expect(await sha256Hex(other)).toBe(OTHER_SHA)
    const o = parseCif(other, 'gypsum-I').structure!
    expect(o.spaceGroupName).toBe('I 1 2/c 1')
    expect(o.lattice).toEqual({ a: 5.67, b: 15.201, c: 6.533, alpha: 90, beta: 118.6, gamma: 90 })
    expect(o.volume).toBe(494.4)
    expect(o.sites.length).toBe(5)
    expect(o.atoms.length).toBe(32)
    expect(o.densityMeasured).toBe(2.31)
    expect(o.sites.every((x) => x.uij === null)).toBe(true)
  })

  it('borrows none of its values into the bundled record', () => {
    const s = buildGypsumRecord().structure
    expect(s.spaceGroupName).not.toBe('I 1 2/c 1')
    expect(s.volume).not.toBe(494.4)
    expect(s.lattice.a).not.toBe(5.67)
    expect(s.lattice.beta).not.toBe(118.6)
    expect(s.sites.length).not.toBe(5)
    expect(s.atoms.length).not.toBe(32)
    expect(s.densityMeasured).toBeNull()
    expect(s.sites.some((x) => x.element === 'H')).toBe(true)
    expect(s.rawCif).not.toContain('Cole')
    expect(s.rawCif).not.toContain('Lancucki')
    expect(s.rawCif).not.toContain('_atom_site_attached_hydrogens')
  })
})

describe('gypsum source list', () => {
  it('cites only the structure source, and every id resolves', () => {
    const r = buildGypsumRecord()
    expect(r.sources).toEqual(['henry2009'])
    for (const id of r.sources) expect(referenceById(id)).toBeDefined()
  })

  it('does not reuse another mineral’s specific entries', () => {
    const r = buildGypsumRecord()
    for (const id of [
      'hom', 'hom-halite', 'hom-calcite', 'hom-beryl', 'hom-rutile', 'mindat',
      'levien1980', 'hemley1994', 'finger1978', 'sato1987', 'li2024',
      'markgraf1985', 'hazen1986', 'meagher1979',
    ]) {
      expect(r.sources).not.toContain(id)
    }
  })

  it('does not claim an IMA symbol that was not verified from the publisher', () => {
    expect(buildGypsumRecord().sources).not.toContain('warr2021')
    expect(referenceById('warr2021')!.usedFor).not.toMatch(/Gypsum/)
  })

  it('records the citation, DOI, licence and the limits of the verification', () => {
    const ref = referenceById('henry2009')!
    expect(ref.citation).toContain('Henry')
    expect(ref.citation).toContain('Weller')
    expect(ref.citation).toContain('Wilson')
    expect(ref.citation).toContain('2009')
    expect(ref.citation).toContain('Journal of Applied Crystallography')
    expect(ref.citation).toContain('1176–1188')
    expect(ref.doi).toBe('10.1107/S0021889809043210')
    expect(ref.url).toBe('https://www.crystallography.net/cod/2300258.cif')
    expect(ref.usedFor).toMatch(/COD 2300258/)
    expect(ref.usedFor).toMatch(/neutron powder diffraction/i)
    expect(ref.usedFor).toMatch(/attribution/i)
    expect(ref.usedFor).toMatch(/unknown/)
    expect(ref.usedFor).toMatch(/CaH4SO6/)
    expect(ref.usedFor).toMatch(/2\.30576/)
    expect(ref.usedFor).toMatch(/5000039/)
    expect(ref.usedFor).toMatch(/spectroscopy/i)
    expect(ref.usedFor).toMatch(/publisher/i)
  })
})

describe('the planned-mineral list is unchanged by gypsum', () => {
  it('keeps exactly Fluorite and Corundum in that order', () => {
    expect(PLANNED_MINERALS.map((p) => p.name)).toEqual(['Fluorite', 'Corundum'])
    expect(PLANNED_MINERALS.map((p) => p.formula)).toEqual(['CaF2', 'Al2O3'])
  })

  it('leaves no planned species that is already bundled', () => {
    const bundled = [
      buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(),
      buildBerylRecord(), buildRutileRecord(), buildGypsumRecord(),
    ]
    const names = new Set(bundled.map((m) => m.name))
    const formulas = new Set(bundled.map((m) => m.formula))
    for (const p of PLANNED_MINERALS) {
      expect(names.has(p.name)).toBe(false)
      expect(formulas.has(p.formula)).toBe(false)
    }
  })
})