import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import {
  ATOM_INSTANCE_BUDGET,
  maxEqualSupercell,
  resolveSupercellBudget,
} from '../lib/renderBudget'
import { cellVolume, parseCif, PARSER_TOLERANCES } from '../lib/cif'
import { CONSISTENCY_TOLERANCES } from '../lib/validate'
import { checkClosure, parseSymop, resolveSpaceGroup } from '../lib/symmetry'
import {
  bondCutoff,
  buildSupercell,
  densityFromCell,
  findPolyhedra,
  geometryStats,
} from '../lib/crystal'
import type { DisplayAtom, Polyhedron, SupercellResult, Vec3 } from '../lib/crystal'
import { molarMass } from '../lib/chemistry'
import { referenceById } from './references'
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
  BUNDLED_GROSSULAR_CIF,
} from './library'
import { GROSSULAR_ACCENT, GROSSULAR_GEOLOGY, GROSSULAR_PROPERTIES } from './grossular'
import { PLANNED_MINERALS } from './quartz'

const FIXTURE = join(__dirname, '../lib/__fixtures__/cif/grossular-9000439.cif')
// Independently computed from the downloaded bytes with sha256sum, not from the app.
const GROSSULAR_SHA = '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8'
const SOURCE_URL = 'https://www.crystallography.net/cod/9000439.html'
const LICENSE =
  'The file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained.'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy grossular entry.'
// The frozen Si-O sanity gate shared with the other nesosilicates.
const SI_O_GATE: [number, number] = [1.55, 1.85]

function supercell(n: [number, number, number], complete: boolean): SupercellResult {
  const s = buildGrossularRecord().structure
  return buildSupercell(s.atoms, s.lattice, n, complete)
}

function corePolyhedra(sc: SupercellResult): Polyhedron[] {
  const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
  return findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
}

function tally(poly: Polyhedron[]): Record<string, number> {
  const t: Record<string, number> = {}
  for (const p of poly) {
    const k = `${p.element}${p.vertices.length}`
    t[k] = (t[k] ?? 0) + 1
  }
  return t
}

function labelTally(sc: SupercellResult, poly: Polyhedron[]): Record<string, number> {
  const byKey = new Map(sc.atoms.map((a) => [a.key, a.label]))
  const t: Record<string, number> = {}
  for (const p of poly) {
    const k = `${byKey.get(p.centerKey)}${p.vertices.length}`
    t[k] = (t[k] ?? 0) + 1
  }
  return t
}

function elementAt(atoms: DisplayAtom[], v: Vec3): string {
  const hit = atoms.find(
    (a) => Math.hypot(a.cart[0] - v[0], a.cart[1] - v[1], a.cart[2] - v[2]) < 1e-9,
  )
  if (!hit) throw new Error('polyhedron vertex matches no atom in the supercell')
  return hit.element
}

function bondKinds(sc: SupercellResult): Record<string, number> {
  const k: Record<string, number> = {}
  for (const b of sc.bonds) {
    const pair = [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('-')
    k[pair] = (k[pair] ?? 0) + 1
  }
  return k
}

// All bonded neighbours, including the cation-cation contacts the supercell
// builder creates within the covalent-radius cutoff. Coordination numbers must
// NOT be read from this unfiltered list.
function allNeighbours(sc: SupercellResult, index: number): string[] {
  return sc.bonds
    .filter((b) => b.a === index || b.b === index)
    .map((b) => sc.atoms[b.a === index ? b.b : b.a].element)
    .sort()
}

function oxygenNeighbourCount(sc: SupercellResult, index: number): number {
  return sc.bonds
    .filter((b) => b.a === index || b.b === index)
    .map((b) => sc.atoms[b.a === index ? b.b : b.a].element)
    .filter((e) => e === 'O').length
}

function siOBondLengths(sc: SupercellResult): number[] {
  return sc.bonds
    .filter((b) => [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('-') === 'O-Si')
    .map((b) => b.length)
}

function vertexKey(v: Vec3): string {
  return v.map((x) => x.toFixed(6)).join(',')
}

function sharingHistogram(poly: Polyhedron[]): Record<string, number> {
  const h: Record<string, number> = {}
  for (let i = 0; i < poly.length; i++) {
    for (let j = i + 1; j < poly.length; j++) {
      const set = new Set(poly[i].vertices.map(vertexKey))
      const shared = poly[j].vertices.filter((v) => set.has(vertexKey(v))).length
      h[String(shared)] = (h[String(shared)] ?? 0) + 1
    }
  }
  return h
}

function coreAtoms(sc: SupercellResult): { a: DisplayAtom; i: number }[] {
  return sc.atoms.map((a, i) => ({ a, i })).filter((x) => !x.a.boundary)
}

describe('the bundled grossular CIF is the COD 9000439 datablock, preserved byte-for-byte', () => {
  it('is byte-identical to the corpus fixture', () => {
    expect(BUNDLED_GROSSULAR_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_GROSSULAR_CIF)).toBe(GROSSULAR_SHA)
    expect(buildGrossularRecord().structure.provenance.sha256).toBe(GROSSULAR_SHA)
  })

  it('preserves the LF line endings and the 4,037-byte length of the COD source', () => {
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('\r')
    expect(BUNDLED_GROSSULAR_CIF.length).toBe(4037)
  })

  it('is the grossular "T = 25 deg C" datablock, not the pyrope determination', () => {
    expect(BUNDLED_GROSSULAR_CIF).toContain('data_9000439')
    expect(BUNDLED_GROSSULAR_CIF).toContain('_chemical_name_mineral           Grossular')
    expect(BUNDLED_GROSSULAR_CIF).toContain('T = 25 deg C')
    expect(BUNDLED_GROSSULAR_CIF).toContain('The crystal structures of pyrope and grossularite')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('9000236')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('9000622')
  })

  it('keeps the COD header licence, revision and retrieval date verbatim', () => {
    expect(BUNDLED_GROSSULAR_CIF).toContain('#$Revision: 291269')
    expect(BUNDLED_GROSSULAR_CIF).toContain('#$Date: 2024-04-18')
    // The header wraps the licence over three comment lines.
    expect(BUNDLED_GROSSULAR_CIF).toContain(
      '# The file may be used within the scientific community so long as\n' +
        '# proper attribution is given to the journal article from which the\n' +
        '# data were obtained.',
    )
    expect(BUNDLED_GROSSULAR_CIF).toContain('_database_code_amcsd             0000450')
    expect(BUNDLED_GROSSULAR_CIF).toContain('AMCSD 0000450')
  })

  it('records the source artifact, its checksum and the attribution licence in provenance', () => {
    const p = buildGrossularRecord().structure.provenance
    expect(p.fileName).toBe('grossular.cif')
    expect(p.sourceId).toBe('9000439')
    expect(p.sourceUrl).toBe(SOURCE_URL)
    expect(p.sha256).toBe(GROSSULAR_SHA)
    expect(p.retrieved).toBe('2024-04-18')
    expect(p.imported).toBe('2026-11-18')
    expect(p.license).toBe(LICENSE)
  })
})

describe('the grossular structure is the Meagher 1975 25 °C determination', () => {
  const s = buildGrossularRecord().structure

  it('parses without errors or warnings', () => {
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
    expect(s.rawCif).toBe(BUNDLED_GROSSULAR_CIF)
  })

  it('reports the experimental cubic cell, not the handbook cell', () => {
    expect(s.lattice).toEqual({
      a: 11.846,
      b: 11.846,
      c: 11.846,
      alpha: 90,
      beta: 90,
      gamma: 90,
    })
    expect(s.volume).toBe(1662.322)
    expect(s.crystalSystem).toBe('cubic')
    // The handbook lists a = 11.851 Å; it is never substituted for the refinement.
    expect(s.lattice.a).not.toBe(11.851)
    expect(BUNDLED_GROSSULAR_CIF).toContain('_cell_length_a                   11.846')
    expect(BUNDLED_GROSSULAR_CIF).toContain('_cell_volume                     1662.322')
  })

  it('recomputes the cell volume within the parser tolerance', () => {
    const recomputed = cellVolume(s.lattice)
    expect(Math.abs(recomputed - s.volume) / s.volume).toBeLessThan(
      PARSER_TOLERANCES.cell_volume_rel_warn,
    )
    expect(recomputed).toBeCloseTo(1662.322, 3)
  })

  it('reports I a -3 d (#230), Z = 8 and the ideal Ca3Al2Si3O12 formula', () => {
    expect(s.spaceGroupName).toBe('I a -3 d')
    expect(s.spaceGroupNumber).toBe(230)
    expect(s.z).toBe(8)
    expect(BUNDLED_GROSSULAR_CIF).toContain('_space_group_IT_number           230')
    expect(BUNDLED_GROSSULAR_CIF).toContain("_symmetry_space_group_name_H-M   'I a -3 d'")
    expect(BUNDLED_GROSSULAR_CIF).toContain("_chemical_formula_sum            'Al2 Ca3 O12 Si3'")
    expect(buildGrossularRecord().formula).toBe('Ca3Al2Si3O12')
  })

  it('keeps the four reported asymmetric sites verbatim', () => {
    expect(
      s.sites.map((x) => [x.label, x.element, x.fract, x.occupancy, x.multiplicity]),
    ).toEqual([
      ['Ca', 'Ca', [0.125, 0, 0.25], 1, 24],
      ['Al', 'Al', [0, 0, 0], 1, 16],
      ['Si', 'Si', [0, 0.25, 0.375], 1, 24],
      ['O', 'O', [0.038, 0.0447, 0.6512], 1, 96],
    ])
  })

  it('defaults occupancy to 1.000 because the file has no occupancy column (assumed, not measured)', () => {
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_atom_site_occupancy')
    expect(s.sites.every((x) => x.occupancy === 1)).toBe(true)
    expect(s.provenance.detail).toMatch(/no _atom_site_occupancy column/)
    expect(s.provenance.detail).toMatch(/assumed default, not a reported measurement/)
  })

  it('keeps the six-component ADPs for Ca, Si and O and invents none for Al', () => {
    const uij = new Map(s.sites.map((x) => [x.label, x.uij]))
    expect(uij.get('Ca')).toEqual([0.00519, 0.00483, 0.00483, 0, 0, 0.00043])
    expect(uij.get('Si')).toEqual([0.001, 0.001, 0.0096, 0, 0, 0])
    expect(uij.get('O')).toEqual([0.00547, 0.00227, 0.00633, -0.0032, -0.00249, 0.00064])
    expect(uij.get('Al')).toBeNull()
    expect(BUNDLED_GROSSULAR_CIF).toContain('_atom_site_aniso_U_11')
    expect(BUNDLED_GROSSULAR_CIF).toContain('Al 0.00000 0.00000 0.00000 0.00507')
    expect(s.provenance.detail).toMatch(/sites\[\]\.uij stays null for Al/)
    expect(s.provenance.detail).toMatch(/no anisotropic tensor is invented/)
  })

  it('leaves wyckoff null and carries 24c / 16a / 24d / 96h as curated metadata', () => {
    expect(s.sites.every((x) => x.wyckoff === null)).toBe(true)
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_atom_site_Wyckoff_symbol')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_atom_site_symmetry_multiplicity')
    expect(s.provenance.detail).toMatch(/Ca 24c/)
    expect(s.provenance.detail).toMatch(/Al 16a/)
    expect(s.provenance.detail).toMatch(/Si 24d/)
    expect(s.provenance.detail).toMatch(/O 96h/)
    expect(s.provenance.detail).toMatch(/not read from the bytes/)
  })

  it('expands four sites to 160 atoms: Ca24 Al16 Si24 O96 = 8 x Ca3Al2Si3O12', () => {
    const counts: Record<string, number> = {}
    for (const a of s.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1
    expect(s.atoms.length).toBe(160)
    expect(counts).toEqual({ Ca: 24, Al: 16, Si: 24, O: 96 })
    expect(s.z! * 3).toBe(counts.Ca)
    expect(s.z! * 2).toBe(counts.Al)
    expect(s.z! * 3).toBe(counts.Si)
    expect(s.z! * 12).toBe(counts.O)
  })

  it('keeps the diffraction density and invents no measured density', () => {
    expect(s.densityDiffraction).toBe(3.6)
    expect(s.densityMeasured).toBeNull()
    expect(BUNDLED_GROSSULAR_CIF).toContain('_exptl_crystal_density_diffrn    3.600')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_exptl_crystal_density_meas')
  })

  it('agrees with the app-computed density inside both validator tolerances', () => {
    const rho = densityFromCell(s.z!, molarMass('Ca3Al2Si3O12'), s.volume)
    expect(molarMass('Ca3Al2Si3O12')).toBeCloseTo(450.441, 3)
    expect(rho.toFixed(4)).toBe('3.5997')
    const rel = Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_warn)
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_error)
    expect(rel).toBeLessThan(0.0001)
  })

  it('parses the ambient temperature into conditions and infers no pressure', () => {
    expect(BUNDLED_GROSSULAR_CIF).toContain('_diffrn_ambient_temperature      298.15')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_diffrn_ambient_pressure')
    expect(s.conditions).toBe('T = 298.15 K')
    expect(s.provenance.detail).toMatch(/no pressure is inferred/)
  })
})

describe('grossular symmetry is complete and closed (Ia-3d, 96 operations)', () => {
  const s = buildGrossularRecord().structure

  it('lists 96 operations, all distinct and all parseable', () => {
    expect(s.symmetryOperations.length).toBe(96)
    expect(new Set(s.symmetryOperations).size).toBe(96)
    const ops = s.symmetryOperations.map((o) => parseSymop(o))
    expect(ops.every((o) => o !== null)).toBe(true)
  })

  it('passes closure and contains the identity and the inversion', () => {
    const ops = s.symmetryOperations
      .map((o) => parseSymop(o))
      .filter((o): o is NonNullable<typeof o> => o !== null)
    expect(checkClosure(ops)).toEqual({ closed: true, hasIdentity: true })
    expect(s.symmetryOperations).toContain('x,y,z')
    expect(s.symmetryOperations).toContain('-x,-y,-z')
  })

  it('matches the library operation set for Ia-3d exactly, regardless of listing order', () => {
    const spaceGroup = resolveSpaceGroup({ itNumber: 230, hm: 'I a -3 d', hall: '-I 4bd 2c 3' })
    expect(spaceGroup).not.toBeNull()
    expect(spaceGroup!.number).toBe(230)
    // The COD datablock lists the same 96 operations in a different order and
    // with translations expressed modulo 1; compare the normalized operations.
    const opKey = (expr: string) => {
      const op = parseSymop(expr)
      if (!op) throw new Error(`unparseable operation ${expr}`)
      const trans = op.trans.map((v) => {
        const x = ((v % 1) + 1) % 1
        return x < 1e-9 || x > 1 - 1e-9 ? 0 : Number(x.toFixed(6))
      })
      return [...op.rot.flat(), ...trans].join(',')
    }
    const cifSet = new Set(s.symmetryOperations.map(opKey))
    const libSet = new Set(spaceGroup!.operations.map(opKey))
    expect(cifSet.size).toBe(96)
    expect(cifSet).toEqual(libSet)
    expect(s.symmetryOperations[0]).toBe('x,y,z')
    expect(s.symmetryOperations[s.symmetryOperations.length - 1]).toBe('1/2-y,1/2-z,1/2-x')
  })
})

describe('grossular geometry reproduces the garnet Si-O, Al-O and Ca-O distances', () => {
  const sc = supercell([1, 1, 1], true)

  it('places every Si-O bond at 1.6469 Å inside the 1.55-1.85 Å gate', () => {
    const lengths = siOBondLengths(sc)
    expect(lengths.length).toBe(120)
    expect(Math.min(...lengths)).toBeCloseTo(1.646915, 5)
    expect(Math.max(...lengths)).toBeCloseTo(1.646915, 5)
    for (const d of lengths) {
      expect(d).toBeGreaterThanOrEqual(SI_O_GATE[0])
      expect(d).toBeLessThanOrEqual(SI_O_GATE[1])
    }
  })

  it('detects 123 Al-O bonds at 1.9212 Å', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const alO = stats.bondStats.find((b) => b.pair === 'Al–O')!
    expect(alO.count).toBe(123)
    expect(alO.min).toBeCloseTo(1.921227, 5)
    expect(alO.max).toBeCloseTo(1.921227, 5)
    expect(alO.mean).toBeCloseTo(1.921227, 5)
  })

  it('detects 258 Ca-O bonds spanning 2.3192-2.4927 Å', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const caO = stats.bondStats.find((b) => b.pair === 'Ca–O')!
    expect(caO.count).toBe(258)
    expect(caO.min).toBeCloseTo(2.319171, 5)
    expect(caO.max).toBeCloseTo(2.49269, 5)
    expect(caO.mean).toBeCloseTo(2.399878, 5)
  })

  it('keeps the tetrahedral, octahedral and dodecahedral angle statistics', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const oSiO = stats.angleStats.find((a) => a.label === 'O–Si–O')!
    expect(oSiO.count).toBe(156)
    expect(oSiO.min).toBeCloseTo(102.521, 3)
    expect(oSiO.max).toBeCloseTo(113.054, 3)
    // A regular tetrahedron would give 109.471°; the SiO4 is slightly distorted.
    expect(oSiO.mean).toBeCloseTo(109.813, 3)
    const oAlO = stats.angleStats.find((a) => a.label === 'O–Al–O')!
    expect(oAlO.count).toBe(252)
    expect(oAlO.min).toBeCloseTo(88.507, 3)
    // Trans pairs across the AlO6 octahedra reach 180°.
    expect(oAlO.max).toBeCloseTo(180, 6)
    const caOCa = stats.angleStats.find((a) => a.label === 'Ca–O–Ca')!
    expect(caOCa.count).toBe(105)
    expect(caOCa.mean).toBeCloseTo(97.773, 3)
    const siOAl = stats.angleStats.find((a) => a.label === 'Si–O–Al')!
    expect(siOAl.count).toBe(21)
    expect(siOAl.mean).toBeCloseTo(136.098, 3)
    const caOSi = stats.angleStats.find((a) => a.label === 'Ca–O–Si')!
    expect(caOSi.count).toBe(168)
    expect(caOSi.min).toBeCloseTo(95.104, 3)
    expect(caOSi.max).toBeCloseTo(121.01, 3)
    expect(caOSi.mean).toBeCloseTo(106.669, 3)
  })

  it('also creates cation-cation contacts, which are not chemical bonds', () => {
    const kinds = bondKinds(sc)
    expect(kinds['Ca-O']).toBe(258)
    expect(kinds['Al-O']).toBe(123)
    expect(kinds['O-Si']).toBe(120)
    expect(kinds['Ca-Ca']).toBe(69)
    expect(kinds['Al-Ca']).toBe(129)
    expect(kinds['Ca-Si']).toBe(60)
    expect(sc.bonds.length).toBe(759)
    expect(bondCutoff('Ca', 'O')).toBeCloseTo(3.025, 6)
    expect(bondCutoff('Al', 'O')).toBeCloseTo(2.3375, 6)
    expect(bondCutoff('Si', 'O')).toBeCloseTo(2.2125, 6)
    expect(bondCutoff('Ca', 'Ca')).toBeCloseTo(4.4, 6)
  })
})

describe('grossular polyhedra are SiO4 tetrahedra, AlO6 octahedra and CaO8 dodecahedra', () => {
  it('tallies {Ca8: 24, Al6: 16, Si4: 24} in the 1x1x1 complete-surface core', () => {
    const sc = supercell([1, 1, 1], true)
    expect(sc.atoms.length).toBe(334)
    expect(sc.atoms.filter((a) => !a.boundary).length).toBe(160)
    expect(sc.bonds.length).toBe(759)
    const poly = corePolyhedra(sc)
    expect(poly.length).toBe(64)
    expect(tally(poly)).toStrictEqual({ Ca8: 24, Al6: 16, Si4: 24 })
    expect(labelTally(sc, poly)).toStrictEqual({ Ca8: 24, Al6: 16, Si4: 24 })
  })

  it('adds only halo-centred Ca4 fragments beyond the core in the full 1x1x1 display', () => {
    const sc = supercell([1, 1, 1], true)
    const all = findPolyhedra(sc.atoms, sc.bonds)
    expect(all.length).toBe(70)
    expect(tally(all)).toStrictEqual({ Ca8: 24, Al6: 16, Si4: 24, Ca4: 6 })
  })

  it('scales the core polyhedra with n^3 at 2x2x2', () => {
    const two = supercell([2, 2, 2], true)
    expect(two.atoms.length).toBe(1943)
    expect(two.atoms.filter((a) => !a.boundary).length).toBe(1280)
    expect(two.bonds.length).toBe(5382)
    const poly = corePolyhedra(two)
    expect(poly.length).toBe(512)
    expect(tally(poly)).toStrictEqual({ Ca8: 192, Al6: 128, Si4: 192 })
    expect(labelTally(two, poly)).toStrictEqual({ Ca8: 192, Al6: 128, Si4: 192 })
    expect(tally(findPolyhedra(two.atoms, two.bonds))).toStrictEqual({
      Ca8: 192,
      Al6: 128,
      Si4: 192,
      Ca4: 36,
    })
  })

  it('never makes oxygen a centre, and every ligand vertex is oxygen', () => {
    for (const n of [[1, 1, 1], [2, 2, 2]] as [number, number, number][]) {
      const sc = supercell(n, true)
      const all = findPolyhedra(sc.atoms, sc.bonds)
      expect(all.some((p) => p.element === 'O')).toBe(false)
      for (const p of corePolyhedra(sc)) {
        expect(['Ca', 'Al', 'Si']).toContain(p.element)
        expect(p.vertices.length).toBe(p.element === 'Ca' ? 8 : p.element === 'Al' ? 6 : 4)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
    }
  })

  it('keeps the SiO4 tetrahedra and AlO6 octahedra isolated: no vertex sharing at all', () => {
    const one = supercell([1, 1, 1], true)
    const si = corePolyhedra(one).filter((p) => p.element === 'Si')
    const al = corePolyhedra(one).filter((p) => p.element === 'Al')
    expect(si.length).toBe(24)
    expect(al.length).toBe(16)
    // C(24,2) = 276 tetrahedron pairs and C(16,2) = 120 octahedron pairs,
    // every one sharing zero vertices.
    expect(sharingHistogram(si)).toStrictEqual({ '0': 276 })
    expect(sharingHistogram(al)).toStrictEqual({ '0': 120 })
    const two = supercell([2, 2, 2], true)
    expect(sharingHistogram(corePolyhedra(two).filter((p) => p.element === 'Si'))).toStrictEqual({
      '0': 18336,
    })
    expect(sharingHistogram(corePolyhedra(two).filter((p) => p.element === 'Al'))).toStrictEqual({
      '0': 8128,
    })
  })

  it('shares CaO8 dodecahedra only by corners, never by edges or faces', () => {
    const one = supercell([1, 1, 1], true)
    const ca = corePolyhedra(one).filter((p) => p.element === 'Ca')
    expect(ca.length).toBe(24)
    // C(24,2) = 276 pairs: 249 share no vertex, 27 share exactly two (one edge).
    expect(sharingHistogram(ca)).toStrictEqual({ '0': 249, '2': 27 })
    const two = supercell([2, 2, 2], true)
    // C(192,2) = 18336 pairs: 18042 isolated and 294 edge-sharing.
    expect(sharingHistogram(corePolyhedra(two).filter((p) => p.element === 'Ca'))).toStrictEqual({
      '0': 18042,
      '2': 294,
    })
  })

  it('truncates the display when completeSurface is off (documented existing behaviour)', () => {
    // With the surface incomplete the single cell loses ligands, so Ca falls to
    // six- and four-coordination. Every coordination claim above is made on the
    // complete-surface core, never on the truncated display.
    const one = supercell([1, 1, 1], false)
    expect(one.atoms.length).toBe(160)
    expect(one.bonds.length).toBe(393)
    expect(tally(corePolyhedra(one))).toStrictEqual({
      Ca8: 6,
      Ca6: 6,
      Ca4: 6,
      Al6: 9,
      Si4: 12,
    })
    const three = supercell([3, 3, 3], false)
    expect(three.atoms.length).toBe(4320)
    expect(three.bonds.length).toBe(13779)
    expect(tally(corePolyhedra(three))).toStrictEqual({
      Ca8: 450,
      Ca6: 90,
      Ca4: 90,
      Al6: 341,
      Si4: 540,
    })
  })
})

describe('grossular topology: O is 1 Si + 2 Ca + 1 Al; Si CN4, Al CN6, Ca CN8', () => {
  for (const n of [[1, 1, 1], [2, 2, 2]] as [number, number, number][]) {
    it(`holds the garnet coordination environments throughout the ${n[0]}x${n[0]}x${n[0]} core`, () => {
      const sc = supercell(n, true)
      const core = coreAtoms(sc)
      expect(core.length).toBe(160 * n[0] ** 3)
      expect(core.filter((x) => x.a.element === 'O').length).toBe(96 * n[0] ** 3)
      for (const { a, i } of core) {
        if (a.element === 'O') {
          expect(allNeighbours(sc, i)).toEqual(['Al', 'Ca', 'Ca', 'Si'])
        } else if (a.element === 'Si') {
          expect(oxygenNeighbourCount(sc, i)).toBe(4)
          expect(allNeighbours(sc, i)).toEqual(['Ca', 'Ca', 'O', 'O', 'O', 'O'])
        } else if (a.element === 'Al') {
          expect(oxygenNeighbourCount(sc, i)).toBe(6)
          expect(allNeighbours(sc, i)).toEqual([
            'Ca', 'Ca', 'Ca', 'Ca', 'Ca', 'Ca',
            'O', 'O', 'O', 'O', 'O', 'O',
          ])
        } else {
          expect(a.element).toBe('Ca')
          expect(oxygenNeighbourCount(sc, i)).toBe(8)
          expect(allNeighbours(sc, i)).toEqual([
            'Al', 'Al', 'Al', 'Al',
            'Ca', 'Ca', 'Ca', 'Ca',
            'O', 'O', 'O', 'O', 'O', 'O', 'O', 'O',
            'Si', 'Si',
          ])
        }
      }
    })
  }
})

describe('grossular respects the shared rendering budget without truncation', () => {
  const s = buildGrossularRecord().structure

  it('uses the shared 2,400-atom budget and computes a maximum equal supercell of 2', () => {
    expect(ATOM_INSTANCE_BUDGET).toBe(2400)
    expect(maxEqualSupercell(s, true)).toBe(2)
    expect(maxEqualSupercell(s, false)).toBe(2)
  })

  it('clamps 1x1x1, 2x2x2 and 3x3x3 requests to the effective supercell', () => {
    expect(resolveSupercellBudget(s, true, [1, 1, 1])).toEqual({
      requested: [1, 1, 1],
      max: 2,
      effective: [1, 1, 1],
    })
    expect(resolveSupercellBudget(s, true, [2, 2, 2])).toEqual({
      requested: [2, 2, 2],
      max: 2,
      effective: [2, 2, 2],
    })
    expect(resolveSupercellBudget(s, true, [3, 3, 3])).toEqual({
      requested: [3, 3, 3],
      max: 2,
      effective: [2, 2, 2],
    })
    expect(resolveSupercellBudget(s, true, [2, 3, 3]).effective).toEqual([2, 2, 2])
    expect(resolveSupercellBudget(s, false, [3, 3, 3]).effective).toEqual([2, 2, 2])
  })

  it('displays 334 atoms at 1x1x1 and 1,943 at the effective 2x2x2, all below budget', () => {
    const one = supercell([1, 1, 1], true)
    const two = supercell([2, 2, 2], true)
    expect(one.atoms.length).toBe(334)
    expect(two.atoms.length).toBe(1943)
    expect(one.atoms.length).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
    expect(two.atoms.length).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
    // The requested 3x3x3 (which would be 4,320 atoms) resolves to this same display.
    expect(resolveSupercellBudget(s, true, [3, 3, 3]).effective).toEqual([2, 2, 2])
  })

  it('keeps the core composition equal to n^3 x Ca24Al16Si24O96', () => {
    for (const n of [1, 2]) {
      const sc = supercell([n, n, n], true)
      const counts: Record<string, number> = {}
      for (const a of sc.atoms.filter((x) => !x.boundary)) {
        counts[a.element] = (counts[a.element] ?? 0) + 1
      }
      expect(counts).toEqual({
        Ca: 24 * n ** 3,
        Al: 16 * n ** 3,
        Si: 24 * n ** 3,
        O: 96 * n ** 3,
      })
    }
  })
})

describe('the parser rejects corrupted grossular symmetry and never assumes P1', () => {
  // The Hall symbol takes precedence in the resolver, so a declared IT number
  // that contradicts the H-M symbol is only caught once the Hall symbol is
  // removed; the negative test follows that route, as for the other COD records.
  const NO_HALL = BUNDLED_GROSSULAR_CIF.replace(
    /_symmetry_space_group_name_Hall\s+'-I 4bd 2c 3'\n/,
    '',
  )
  const SYMOP_LOOP =
    /loop_\n_space_group_symop_operation_xyz\n[\s\S]*?loop_\n_atom_site_aniso_label/

  it('accepts the unmutated datablock as a positive control', () => {
    const r = parseCif(BUNDLED_GROSSULAR_CIF, 'positive control')
    expect(r.structure).not.toBeNull()
    expect(r.report.errors).toEqual([])
    expect(r.structure!.symmetryOperations.length).toBe(96)
  })

  it('rejects a wrong International Tables number that contradicts the H-M symbol', () => {
    const mutated = NO_HALL.replace(/_space_group_IT_number\s+230/, '_space_group_IT_number 227')
    const r = parseCif(mutated, 'wrong IT number 227')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /resolves to space group 230/.test(e))).toBe(true)
    expect(r.report.errors.some((e) => /International Tables number is 227/.test(e))).toBe(true)
    expect(
      r.report.errors.some((e) =>
        /Symmetry operation count \(96\) is not valid for space group 227/.test(e),
      ),
    ).toBe(true)
  })

  it('rejects an incomplete symmetry-operation list (2 of 96)', () => {
    const mutated = BUNDLED_GROSSULAR_CIF.replace(
      SYMOP_LOOP,
      'loop_\n_space_group_symop_operation_xyz\nx,y,z\n-x,-y,-z\nloop_\n_atom_site_aniso_label',
    )
    const r = parseCif(mutated, 'incomplete symops 2 of 96')
    expect(r.structure).toBeNull()
    expect(
      r.report.errors.some((e) =>
        /Symmetry operation count \(2\) is not valid for space group 230/.test(e),
      ),
    ).toBe(true)
  })

  it('refuses to assume P1 when no symops and no resolvable space group remain', () => {
    const mutated = NO_HALL.replace(/_symmetry_space_group_name_H-M\s+'I a -3 d'\n/, '')
      .replace(/_space_group_IT_number\s+230\n/, '')
      .replace(SYMOP_LOOP, 'loop_\n_atom_site_aniso_label')
    const r = parseCif(mutated, 'no symops no space group')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /refusing to assume P1/i.test(e))).toBe(true)
  })

  it('rejects a formula with the wrong Ca count', () => {
    const mutated = BUNDLED_GROSSULAR_CIF.replace(
      /_chemical_formula_sum\s+'Al2 Ca3 O12 Si3'/,
      "_chemical_formula_sum 'Al2 Ca2 O12 Si3'",
    )
    const r = parseCif(mutated, 'formula Ca2')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /Cell contents for Ca \(24\.000\)/.test(e))).toBe(true)
    expect(r.report.errors.some((e) => /reported density \(3\.6 g\/cm³\)/.test(e))).toBe(true)
  })

  it('rejects a formula that omits Si', () => {
    const mutated = BUNDLED_GROSSULAR_CIF.replace(
      /_chemical_formula_sum\s+'Al2 Ca3 O12 Si3'/,
      "_chemical_formula_sum 'Al2 Ca3 O12'",
    )
    const r = parseCif(mutated, 'formula without Si')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /Cell contents for Si \(24\.000\)/.test(e))).toBe(true)
  })

  it('rejects a malformed symmetry operation instead of dropping it', () => {
    const mutated = BUNDLED_GROSSULAR_CIF.replace('\nx,y,z\n', '\nx,y,q\n')
    const r = parseCif(mutated, 'broken symop')
    expect(r.structure).toBeNull()
    expect(
      r.report.errors.some((e) => /Unsupported symmetry operation "x,y,q"/.test(e)),
    ).toBe(true)
  })

  it('rejects a Hall symbol that resolves to a different space group', () => {
    const mutated = BUNDLED_GROSSULAR_CIF.replace(/-I 4bd 2c 3'/, "-I 4bd 2c'")
    const r = parseCif(mutated, 'wrong Hall')
    expect(r.structure).toBeNull()
    expect(
      r.report.errors.some((e) =>
        /Symmetry operation count \(96\) is not valid for space group 142/.test(e),
      ),
    ).toBe(true)
    expect(
      r.report.errors.some((e) =>
        /resolves to space group 230, but the declared International Tables number is 142/.test(e),
      ),
    ).toBe(true)
  })
})

describe('grossular provenance carries the complete experimental disclosure', () => {
  const p = buildGrossularRecord().structure.provenance
  const d = p.detail!

  it('is classified experimental and attributed to Meagher (1975)', () => {
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('meagher1975')
    expect(p.source).toBe('COD 9000439 · AMCSD 0000450')
    expect(d).toContain('Meagher (1975)')
    expect(d).toContain('American Mineralogist 60, 218–228')
    expect(d).toMatch(/single-crystal X-ray/i)
    expect(referenceById('meagher1975')).toBeDefined()
  })

  it('records the COD revision, AMCSD origin and retrieval date', () => {
    expect(d).toContain('COD 9000439')
    expect(d).toContain('AMCSD 0000450')
    expect(d).toContain('revision 291269')
    expect(d).toContain('2024-04-18')
  })

  it('discloses the Asbestos, Quebec specimen analysis without adopting it as the composition', () => {
    expect(d).toContain('Asbestos, Quebec')
    expect(d).toContain('Ca2.96 Mg0.04 Al1.95 Ti0.05 Si3 O12')
    expect(d).toContain('3.62 g/cm³')
    expect(d).toMatch(/not the record composition/)
    expect(d).toMatch(/no _chemical_compound_source tag/)
  })

  it('discloses that occupancy 1.000 is an assumed default, not a measurement', () => {
    expect(d).toMatch(/no _atom_site_occupancy column/)
    expect(d).toContain('occupancy 1.000')
    expect(d).toMatch(/assumed default/)
  })

  it('carries the Ca/Si/O tensors, the Al Uiso, and the publication B factors', () => {
    expect(BUNDLED_GROSSULAR_CIF).toContain('Ca 0.00519 0.00483 0.00483 0.00000 0.00000 0.00043')
    expect(BUNDLED_GROSSULAR_CIF).toContain('Si 0.00100 0.00100 0.00960 0.00000 0.00000 0.00000')
    expect(BUNDLED_GROSSULAR_CIF).toContain('O 0.00547 0.00227 0.00633 -0.00320 -0.00249 0.00064')
    expect(d).toContain('12 values')
    expect(d).toContain('0.00507')
    expect(d).toMatch(/sites\[\]\.uij stays null for Al/)
    expect(d).toContain('B = 0.37(9)')
    expect(d).toContain('Al 0.39(10)')
    expect(d).toContain('7.1091 × 10^−5')
  })

  it('curates wR = 0.024 from the publication, never from a CIF tag', () => {
    expect(d).toContain('wR = 0.024')
    expect(d).toMatch(/no _refine_ls_wR_factor/)
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_refine_ls_wR_factor')
    expect(BUNDLED_GROSSULAR_CIF).not.toContain('_refine_ls_R_factor')
  })

  it('discloses the publication cell a = 11.845(2) Å and invents no esds', () => {
    expect(d).toContain('11.845(2)')
    expect(BUNDLED_GROSSULAR_CIF).not.toMatch(/11\.846\(/)
    expect(d).toMatch(/none are invented/)
  })

  it('parses T = 298.15 K and infers no pressure', () => {
    expect(d).toContain('T = 298.15 K')
    expect(d).toMatch(/no _diffrn_ambient_pressure tag/)
    expect(d).toMatch(/no pressure is inferred/)
  })

  it('distinguishes reported, derived, assumed and curated quantities', () => {
    expect(d).toContain('3.5997')
    expect(d).toContain('M = 450.441')
    expect(d).toMatch(/densityMeasured is null/)
    expect(d).toMatch(/assumed default/)
    expect(d).toMatch(/curated/)
  })

  it('states that COD 9000236 and 9000622 are not the source', () => {
    expect(d).toMatch(/COD 9000236/)
    expect(d).toMatch(/2\.5 % Fe3\+/)
    expect(d).toMatch(/COD 9000622/)
    expect(d).toMatch(/neither alternative is used/)
  })

  it('reports the classifier result with no override and carries no spectroscopy', () => {
    expect(d).toMatch(/classifier returns experimental/)
    expect(d).toMatch(/no override/)
    expect(d).toMatch(/No spectroscopy is taken from this source/)
  })
})

describe('grossular identity is distinct from the other eight bundled minerals', () => {
  it('uses its own id, name, formula and accent', () => {
    const r = buildGrossularRecord()
    const others = [
      buildQuartzRecord(),
      buildHaliteRecord(),
      buildCalciteRecord(),
      buildBerylRecord(),
      buildRutileRecord(),
      buildGypsumRecord(),
      buildPyriteRecord(),
      buildForsteriteRecord(),
    ]
    expect(r.id).toBe('grossular')
    expect(r.name).toBe('Grossular')
    expect(r.formula).toBe('Ca3Al2Si3O12')
    expect(r.accent).toBe(GROSSULAR_ACCENT)
    expect(r.bundled).toBe(true)
    expect(r.schemaVersion).toBe('1.0.0')
    const all = [r, ...others]
    expect(new Set(all.map((m) => m.id)).size).toBe(9)
    expect(new Set(all.map((m) => m.accent)).size).toBe(9)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(9)
  })

  it('does not inherit any other mineral’s curated block', () => {
    const r = buildGrossularRecord()
    expect(r.properties).toBe(GROSSULAR_PROPERTIES)
    expect(r.geology).toBe(GROSSULAR_GEOLOGY)
    expect(r.raman).toBeNull()
  })
})

describe('curated grossular properties are the handbook values', () => {
  const p = GROSSULAR_PROPERTIES

  it('separates all five densities by meaning', () => {
    expect(p.density.value).toContain('3.594')
    expect(p.density.value).toContain('measured')
    expect(p.density.value).toContain('calculated')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-grossular')
    expect(p.density.note).toContain('3.600')
    expect(p.density.note).toContain('3.5997')
    expect(p.density.note).toContain('3.62')
    expect(p.density.note).toContain('11.851')
    expect(p.density.note).toContain('11.846')
    expect(p.density.note).toMatch(/Five quantities/)
  })

  it('quotes an app-computed density the app actually produces from the bundled cell', () => {
    const s = buildGrossularRecord().structure
    const rho = densityFromCell(s.z!, molarMass('Ca3Al2Si3O12'), s.volume)
    expect(rho.toFixed(4)).toBe('3.5997')
    expect(Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!).toBeLessThan(
      CONSISTENCY_TOLERANCES.density_rel_warn,
    )
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('6.5–7')
    expect(p.luster.value).toBe('Vitreous to resinous')
    expect(p.streak.value).toBe('White')
    expect(p.fracture.value).toBe('Uneven to conchoidal')
    expect(p.cleavage.value).toBe('No cleavage reported; parting on {110} rarely observed')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Transparent to opaque')
  })

  it('reports the isotropic optics and the recovered {110} braces', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical class')).toBe('Isotropic; weak strain birefringence')
    expect(byLabel.get('Refractive index n')).toBe('1.734')
    expect(byLabel.get('Color')).toBe(
      'Yellow-green, pale to dark green; golden yellow, pink, red, orange, brownish red, yellowish brown; colorless, white, gray, black; may be sectored; colorless in thin section',
    )
    expect(byLabel.get('Fluorescence')).toBe(
      'Weak golden yellow under long-wave or short-wave ultraviolet light',
    )
    expect(p.optical.length).toBe(4)
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-grossular')).toBe(true)
    expect(p.cleavage.note).toMatch(/f110g/)
  })

  it('derives no birefringence value from the stated strain birefringence', () => {
    const optics = p.optical.find((o) => o.label === 'Optical class')!
    expect(optics.note).toMatch(/no birefringence value/i)
    expect(p.optical.map((o) => o.label.toLowerCase()).some((l) => l === 'birefringence')).toBe(false)
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-grossular')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('does not infer piezoelectricity from the centrosymmetric space group', () => {
    expect(p.piezoelectric.value).not.toMatch(/^(Yes|No)$/i)
    expect(p.piezoelectric.provenance.detail).toMatch(/4\/m 3 2\/m/)
  })

  it('carries no oxidation states and no bond-order analysis', () => {
    expect(p.oxidationStates).toEqual([])
    expect(p.bonding.provenance.detail).toMatch(/bond-order or bond-valence analysis/)
  })

  it('does not import the Georgetown analysis as the record composition', () => {
    const text = JSON.stringify(p)
    // The oxide totals are not properties; the sample formula appears only in
    // the density note, together with the disclaimer that it is not this record.
    for (const specimen of ['39.30', '21.93', '37.10']) {
      expect(text).not.toContain(specimen)
    }
    expect(p.density.note).toContain('(Ca3.00Fe2+0.02)')
    expect(p.density.note).toContain('not the composition of this record')
    expect(buildGrossularRecord().formula).toBe('Ca3Al2Si3O12')
  })

  it('does not assert gem trade names the entry does not use', () => {
    expect(JSON.stringify(p)).not.toMatch(/tsavorite/i)
  })

  it('sources every reported property to a resolvable reference', () => {
    const values = [
      p.hardness, p.density, p.luster, p.streak, p.fracture, p.cleavage,
      p.tenacity, p.diaphaneity, p.piezoelectric, p.meltingPoint, p.phaseTransition,
      ...p.optical, p.bonding,
    ]
    for (const v of values) {
      expect(v.provenance.referenceId).toBeDefined()
      expect(referenceById(v.provenance.referenceId!)).toBeDefined()
    }
  })
})

describe('grossular geology contains only what the handbook reports', () => {
  const g = GROSSULAR_GEOLOGY

  it('records the three compositional series, not polymorphs', () => {
    expect(g.polymorphs).toEqual([])
    expect(g.formation).toMatch(/garnet group/i)
    expect(g.formation).toMatch(/andradite/i)
    expect(g.formation).toMatch(/hibschite/i)
    expect(g.formation).toMatch(/katoite/i)
    expect(g.formation).toMatch(/uvarovite/i)
    expect(g.formation).not.toMatch(/polymorph/i)
  })

  it('leaves varieties and uses empty because the entry has no such sections', () => {
    expect(g.varieties).toEqual([])
    expect(g.uses).toEqual([])
    expect(g.provenance.detail).toMatch(/varieties/i)
  })

  it('leaves the stability field unknown', () => {
    expect(g.stabilityNote.value).toBe(NOT_REPORTED)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
  })

  it('reports the handbook occurrence settings and association list', () => {
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/contact and regionally metamorphosed/i)
    expect(text).toMatch(/calcium metasomatism/i)
    expect(text).toMatch(/schists and serpentinites/i)
    for (const assoc of [
      'calcite', 'dolomite', 'epidote', 'clinozoisite', 'wollastonite',
      'scapolite', 'vesuvianite', 'diopside', 'tremolite', 'quartz',
    ]) {
      expect(text.toLowerCase()).toContain(assoc)
    }
  })

  it('reports the handbook habit verbatim', () => {
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/dodecahedra or trapezohedra/)
    expect(text).toMatch(/15 cm/)
    expect(text).toMatch(/striated faces/)
    expect(text).toMatch(/granular, compact, and massive/)
  })

  it('names only handbook localities, with the recovered ICDD pattern source', () => {
    expect(g.localities.length).toBe(17)
    const names = g.localities.map((l) => `${l.name} ${l.note}`).join(' ')
    for (const place of [
      'Chernyshevsk', 'Yakutia', 'Ala Valley', 'Zillertal', 'Ocna de Fier',
      'Jeffrey mine', 'Asbestos, Quebec', 'Standish', 'Belvidere Mountain',
      'Crestmore', 'Old Cosumnes', 'San Carlos mine', 'Santa Rosa', 'Vesper Peak',
      'Xalostoc', 'Morelos', 'Sierra de la Cruces', 'Lake Jaco', 'Merelani Hills',
      'Taita Hills', 'Georgetown',
    ]) {
      expect(names).toContain(place)
    }
    expect(names).toContain('ICDD 26-292')
    expect(names).toMatch(/not the composition of this record/)
  })

  it('attributes the whole block to the handbook grossular entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-grossular')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })

  it('does not describe the Meagher specimen in the geology block', () => {
    expect(JSON.stringify(g)).not.toContain('Ca2.96')
    expect(JSON.stringify(g)).not.toContain('3.62')
    expect(g.provenance.detail).toMatch(/not described here/)
  })
})

describe('grossular source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const r = buildGrossularRecord()
    for (const id of r.sources) expect(referenceById(id)).toBeDefined()
    expect(r.sources).toEqual(['meagher1975', 'hom-grossular', 'warr2021'])
  })

  it('does not reuse another mineral’s specific entries', () => {
    const r = buildGrossularRecord()
    for (const id of [
      'hom', 'hom-forsterite', 'hom-pyrite', 'hom-halite', 'hom-calcite',
      'hom-beryl', 'hom-rutile', 'smyth1973', 'mcdougall2022', 'levien1980',
      'hemley1994', 'finger1978', 'sato1987', 'li2024', 'markgraf1985',
      'hazen1986', 'meagher1979', 'henry2009',
    ]) {
      expect(r.sources).not.toContain(id)
    }
  })

  it('points the structure reference at the COD CIF and the handbook at its PDF', () => {
    expect(referenceById('meagher1975')!.url).toBe('https://www.crystallography.net/cod/9000439.cif')
    expect(referenceById('hom-grossular')!.url).toBe('https://handbookofmineralogy.org/pdfs/grossular.pdf')
    expect(referenceById('meagher1975')!.citation).toMatch(/Meagher/)
    expect(referenceById('meagher1975')!.citation).toMatch(/1975/)
    expect(referenceById('hom-grossular')!.citation).toMatch(/Handbook of Mineralogy/)
  })

  it('cites the IMA-CNMNC Grs symbol and the garnet-group relatives', () => {
    const warr = referenceById('warr2021')!
    expect(warr.usedFor).toMatch(/Grossular/)
    expect(warr.usedFor).toMatch(/\bGrs\b/)
    expect(warr.usedFor).toMatch(/Andradite/)
    expect(warr.usedFor).toMatch(/\bAdr\b/)
    expect(warr.usedFor).toMatch(/Uvarovite/)
    expect(warr.usedFor).toMatch(/\bUv\b/)
    expect(warr.usedFor).toMatch(/Hibschite/)
    expect(warr.usedFor).toMatch(/Katoite/)
    expect(warr.usedFor).toMatch(/\bHbs\b/)
    expect(warr.usedFor).toMatch(/\bKto\b/)
    expect(warr.usedFor).toMatch(/Garnet group/)
    expect(warr.usedFor).toMatch(/\bGrt\b/)
    expect(warr.usedFor).toMatch(/Hydrogrossular/)
    expect(warr.usedFor).toMatch(/not asserted here as a species/)
  })

  it('records the structure disclosures on the Meagher reference', () => {
    const meagher = referenceById('meagher1975')!
    expect(meagher.usedFor).toMatch(/SHA-256 8871e6b8/)
    expect(meagher.usedFor).toMatch(/4,037 bytes/)
    expect(meagher.usedFor).toMatch(/not primary-verified/)
    expect(meagher.usedFor).toMatch(/no _refine_ls_wR_factor/)
    expect(meagher.usedFor).toMatch(/No spectroscopy is taken from this source/)
  })

  it('discloses that the handbook PDF is not bundled and omits several sections', () => {
    const hom = referenceById('hom-grossular')!
    expect(hom.usedFor).toMatch(/PDF is not bundled/)
    expect(hom.usedFor).toMatch(/ICDD 26-292/)
    expect(hom.usedFor).toMatch(/not used as the composition/)
  })
})

describe('the planned-mineral list no longer offers grossular', () => {
  it('keeps exactly Fluorite and Corundum in that order', () => {
    expect(PLANNED_MINERALS.map((p) => p.name)).toEqual(['Fluorite', 'Corundum'])
  })

  it('leaves no planned species that is already bundled', () => {
    const bundled = [
      buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(),
      buildBerylRecord(), buildRutileRecord(), buildGypsumRecord(),
      buildPyriteRecord(), buildForsteriteRecord(), buildGrossularRecord(),
    ]
    const names = new Set(bundled.map((m) => m.name))
    const formulas = new Set(bundled.map((m) => m.formula))
    for (const p of PLANNED_MINERALS) {
      expect(names.has(p.name)).toBe(false)
      expect(formulas.has(p.formula)).toBe(false)
    }
  })
})
