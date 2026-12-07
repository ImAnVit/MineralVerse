import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { ATOM_INSTANCE_BUDGET } from '../lib/renderBudget'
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
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  BUNDLED_FORSTERITE_CIF,
} from './library'
import { FORSTERITE_ACCENT, FORSTERITE_GEOLOGY, FORSTERITE_PROPERTIES } from './forsterite'
import { PLANNED_MINERALS } from './quartz'

const FIXTURE = join(__dirname, '../lib/__fixtures__/cif/forsterite-9000319.cif')
const DEFECTIVE = join(__dirname, '../lib/__fixtures__/cif/forsterite-1572966.cif')
// Independently computed from the downloaded bytes with sha256sum, not from the app.
const FORSTERITE_SHA = '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd'
const SOURCE_URL = 'https://www.crystallography.net/cod/9000319.html'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy forsterite entry.'
// The eight Pbnm operations exactly as listed in the bundled datablock.
const SYMOP_BLOCK =
  'loop_\n_space_group_symop_operation_xyz\n' +
  'x,y,z\nx,y,1/2-z\n-x,-y,1/2+z\n1/2+x,1/2-y,1/2+z\n' +
  '1/2-x,1/2+y,1/2-z\n1/2-x,1/2+y,z\n1/2+x,1/2-y,-z\n-x,-y,-z\n'
// The frozen Si-O sanity gate: a nesosilicate Si-O bond must fall in this window.
const SI_O_GATE: [number, number] = [1.55, 1.85]

function supercell(n: [number, number, number], complete: boolean): SupercellResult {
  const s = buildForsteriteRecord().structure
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
// NOT be read from this unfiltered list: see oxygenNeighbourCount below.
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

describe('the bundled forsterite CIF is the COD 9000319 datablock, preserved byte-for-byte', () => {
  it('is byte-identical to the corpus fixture', () => {
    expect(BUNDLED_FORSTERITE_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_FORSTERITE_CIF)).toBe(FORSTERITE_SHA)
    expect(buildForsteriteRecord().structure.provenance.sha256).toBe(FORSTERITE_SHA)
  })

  it('preserves the LF line endings and the 2,490-byte length of the COD source', () => {
    // Unlike the pyrite slice, the COD file is pure LF; converting it would change the hash.
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('\r')
    expect(BUNDLED_FORSTERITE_CIF.length).toBe(2490)
  })

  it('is the forsterite "T = 25 C" end-member datablock, not hortonolite', () => {
    expect(BUNDLED_FORSTERITE_CIF).toContain('data_9000319')
    expect(BUNDLED_FORSTERITE_CIF).toContain('_chemical_name_mineral           Forsterite')
    expect(BUNDLED_FORSTERITE_CIF).toContain('T = 25 C')
    expect(BUNDLED_FORSTERITE_CIF).toContain("_chemical_compound_source        Synthetic")
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('9000535')
    // The paper title names both forsterite and hortonolite; the bundled datablock
    // is the forsterite end-member (data_9000319), never the hortonolite 9000535.
    expect(BUNDLED_FORSTERITE_CIF).toContain('forsterite and hortonolite')
  })

  it('keeps the COD header licence, revision and retrieval date verbatim', () => {
    expect(BUNDLED_FORSTERITE_CIF).toContain('#$Revision: 303136')
    expect(BUNDLED_FORSTERITE_CIF).toContain('#$Date: 2025-11-01')
    expect(BUNDLED_FORSTERITE_CIF).toContain('The file may be used within the scientific community')
    expect(BUNDLED_FORSTERITE_CIF).toContain('proper attribution is given to the journal article')
    expect(BUNDLED_FORSTERITE_CIF).toContain('_database_code_amcsd             0000328')
  })

  it('records the source artifact, its checksum and the attribution licence in provenance', () => {
    const p = buildForsteriteRecord().structure.provenance
    expect(p.fileName).toBe('forsterite.cif')
    expect(p.sourceId).toBe('9000319')
    expect(p.sourceUrl).toBe(SOURCE_URL)
    expect(p.sha256).toBe(FORSTERITE_SHA)
    expect(p.retrieved).toBe('2025-11-01')
    expect(p.imported).toBe('2026-11-16')
    expect(p.license).toBe(
      'The file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained.',
    )
  })
})

describe('the forsterite structure is the Smyth & Hazen 25 °C synthetic determination', () => {
  const s = buildForsteriteRecord().structure

  it('parses without errors or warnings', () => {
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
    expect(s.rawCif).toBe(BUNDLED_FORSTERITE_CIF)
  })

  it('reports the experimental orthorhombic cell, not the handbook "synthetic" cell', () => {
    expect(s.lattice).toEqual({ a: 4.756, b: 10.207, c: 5.98, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(290.296)
    expect(s.crystalSystem).toBe('orthorhombic')
    // The handbook lists a = 4.7540 Å; it is never substituted for the refinement.
    expect(s.lattice.a).not.toBe(4.754)
    expect(BUNDLED_FORSTERITE_CIF).toContain('_cell_length_a                   4.756')
    expect(BUNDLED_FORSTERITE_CIF).toContain('_cell_volume                     290.296')
  })

  it('recomputes the cell volume within the parser tolerance', () => {
    const recomputed = cellVolume(s.lattice)
    expect(Math.abs(recomputed - s.volume) / s.volume).toBeLessThan(
      PARSER_TOLERANCES.cell_volume_rel_warn,
    )
    expect(recomputed).toBeCloseTo(290.296, 3)
  })

  it('reports P b n m (#62), Z = 4 and the ideal Mg2SiO4 formula', () => {
    expect(s.spaceGroupName).toBe('P b n m')
    expect(s.spaceGroupNumber).toBe(62)
    expect(s.z).toBe(4)
    expect(BUNDLED_FORSTERITE_CIF).toContain('_space_group_IT_number           62')
    expect(BUNDLED_FORSTERITE_CIF).toContain("_symmetry_space_group_name_H-M   'P b n m'")
    expect(BUNDLED_FORSTERITE_CIF).toContain("_chemical_formula_sum            'Mg2 O4 Si'")
    expect(buildForsteriteRecord().formula).toBe('Mg2SiO4')
  })

  it('keeps the six reported asymmetric sites verbatim', () => {
    expect(s.sites.map((x) => [x.label, x.element, x.fract, x.occupancy, x.multiplicity])).toEqual([
      ['Mg1', 'Mg', [0, 0, 0], 1, 4],
      ['Mg2', 'Mg', [0.9915, 0.2774, 0.25], 1, 4],
      ['Si', 'Si', [0.4262, 0.094, 0.25], 1, 4],
      ['O1', 'O', [0.7657, 0.0913, 0.25], 1, 4],
      ['O2', 'O', [0.2215, 0.4474, 0.25], 1, 4],
      ['O3', 'O', [0.2777, 0.1628, 0.0331], 1, 8],
    ])
  })

  it('defaults occupancy to 1.000 because the file has no occupancy column (assumed, not measured)', () => {
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_atom_site_occupancy')
    expect(s.sites.every((x) => x.occupancy === 1)).toBe(true)
    expect(s.provenance.detail).toMatch(/no _atom_site_occupancy column/)
    expect(s.provenance.detail).toMatch(/assumed default, not a reported measurement/)
  })

  it('leaves uij null because the file reports isotropic ADPs only, and invents no tensor', () => {
    expect(BUNDLED_FORSTERITE_CIF).toContain('_atom_site_U_iso_or_equiv')
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_atom_site_aniso_U_')
    expect(s.sites.every((x) => x.uij === null)).toBe(true)
    // The six isotropic values survive in rawCif and are carried as curated metadata.
    for (const u of ['0.00329', '0.00279', '0.00101', '0.00342', '0.00304']) {
      expect(BUNDLED_FORSTERITE_CIF).toContain(u)
      expect(s.provenance.detail).toContain(u)
    }
    expect(s.provenance.detail).toMatch(/uij stays null/)
    expect(s.provenance.detail).toMatch(/no anisotropic tensor is invented/)
  })

  it('leaves wyckoff null and carries 4a / 4c / 8d as curated metadata', () => {
    expect(s.sites.every((x) => x.wyckoff === null)).toBe(true)
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_atom_site_Wyckoff_symbol')
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_atom_site_symmetry_multiplicity')
    expect(s.provenance.detail).toMatch(/Mg1 4a/)
    expect(s.provenance.detail).toMatch(/4c/)
    expect(s.provenance.detail).toMatch(/O3 8d/)
    expect(s.provenance.detail).toMatch(/not read from the bytes/)
  })

  it('expands six sites to 28 atoms: Mg8 Si4 O16 = 4 x Mg2SiO4', () => {
    const counts: Record<string, number> = {}
    for (const a of s.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1
    expect(s.atoms.length).toBe(28)
    expect(counts).toEqual({ Mg: 8, Si: 4, O: 16 })
    expect(s.z! * 2).toBe(counts.Mg)
    expect(s.z! * 1).toBe(counts.Si)
    expect(s.z! * 4).toBe(counts.O)
  })

  it('keeps the diffraction density and invents no measured density', () => {
    expect(s.densityDiffraction).toBe(3.219)
    expect(s.densityMeasured).toBeNull()
    expect(BUNDLED_FORSTERITE_CIF).toContain('_exptl_crystal_density_diffrn    3.219')
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_exptl_crystal_density_meas')
  })

  it('agrees with the app-computed density inside both validator tolerances', () => {
    const rho = densityFromCell(s.z!, molarMass('Mg2SiO4'), s.volume)
    expect(molarMass('Mg2SiO4')).toBeCloseTo(140.691, 3)
    expect(rho.toFixed(4)).toBe('3.2191')
    const rel = Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_warn)
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_error)
    expect(rel).toBeLessThan(0.0001)
  })

  it('parses the ambient temperature into conditions and infers no pressure', () => {
    expect(BUNDLED_FORSTERITE_CIF).toContain('_diffrn_ambient_temperature      298.15')
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_diffrn_ambient_pressure')
    expect(s.conditions).toBe('T = 298.15 K')
    expect(s.provenance.detail).toMatch(/no pressure is inferred/)
  })
})

describe('forsterite symmetry is complete and closed (Pbnm, 8 operations)', () => {
  const s = buildForsteriteRecord().structure

  it('lists 8 operations, all distinct and all parseable', () => {
    expect(s.symmetryOperations.length).toBe(8)
    expect(new Set(s.symmetryOperations).size).toBe(8)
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

  it('carries the eight operations exactly as the datablock lists them', () => {
    expect(BUNDLED_FORSTERITE_CIF).toContain(SYMOP_BLOCK)
    expect(s.symmetryOperations).toEqual([
      'x,y,z',
      'x,y,1/2-z',
      '-x,-y,1/2+z',
      '1/2+x,1/2-y,1/2+z',
      '1/2-x,1/2+y,1/2-z',
      '1/2-x,1/2+y,z',
      '1/2+x,1/2-y,-z',
      '-x,-y,-z',
    ])
  })
})

describe('forsterite geometry reproduces the nesosilicate Si-O and Mg-O distances', () => {
  const sc = supercell([1, 1, 1], true)

  it('detects 20 Si-O bonds spanning 1.6149-1.6530 Å', () => {
    const lengths = siOBondLengths(sc)
    expect(lengths.length).toBe(20)
    expect(Math.min(...lengths)).toBeCloseTo(1.6149, 4)
    expect(Math.max(...lengths)).toBeCloseTo(1.65303, 4)
    const stats = geometryStats(sc.atoms, sc.bonds)
    const oSi = stats.bondStats.find((b) => b.pair === 'O–Si')!
    expect(oSi.count).toBe(20)
    expect(oSi.min).toBeCloseTo(1.6149, 4)
    expect(oSi.max).toBeCloseTo(1.65303, 4)
    expect(oSi.mean).toBeCloseTo(1.63451, 4)
  })

  it('detects 71 Mg-O bonds spanning 2.0512-2.2144 Å', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const mgO = stats.bondStats.find((b) => b.pair === 'Mg–O')!
    expect(mgO.count).toBe(71)
    expect(mgO.min).toBeCloseTo(2.05121, 4)
    expect(mgO.max).toBeCloseTo(2.21436, 4)
    expect(mgO.mean).toBeCloseTo(2.11054, 4)
  })

  it('keeps the tetrahedral O-Si-O and octahedral O-Mg-O angle statistics', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const oSiO = stats.angleStats.find((a) => a.label === 'O–Si–O')!
    expect(oSiO.count).toBe(24)
    expect(oSiO.min).toBeCloseTo(101.84, 3)
    expect(oSiO.max).toBeCloseTo(116.049, 3)
    // A regular tetrahedron would give 109.471°; the SiO4 here is slightly distorted.
    expect(oSiO.mean).toBeCloseTo(109.152, 3)
    const oMgO = stats.angleStats.find((a) => a.label === 'O–Mg–O')!
    expect(oMgO.count).toBe(131)
    expect(oMgO.min).toBeCloseTo(71.712, 3)
    // Trans pairs across the MgO6 octahedra reach 180°.
    expect(oMgO.max).toBeCloseTo(180, 6)
  })

  it('also creates cation-cation contacts, which are not chemical bonds', () => {
    // The supercell builder bonds any pair within (r_cov1 + r_cov2) x 1.25, so
    // Mg-Mg and Mg-Si contacts appear. findPolyhedra filters ligands to anions,
    // so these never inflate a coordination number.
    const kinds = bondKinds(sc)
    expect(kinds['O-Si']).toBe(20)
    expect(kinds['Mg-O']).toBe(71)
    expect(kinds['Mg-Mg']).toBe(19)
    expect(kinds['Mg-Si']).toBe(17)
    expect(sc.bonds.length).toBe(127)
    expect(bondCutoff('Mg', 'O')).toBeCloseTo(2.5875, 6)
    expect(bondCutoff('Si', 'O')).toBeCloseTo(2.2125, 6)
    expect(bondCutoff('Mg', 'Mg')).toBeCloseTo(3.525, 6)
    const stats = geometryStats(sc.atoms, sc.bonds)
    expect(stats.bondStats.find((b) => b.pair === 'Mg–Mg')!.count).toBe(19)
    expect(stats.bondStats.find((b) => b.pair === 'Mg–Si')!.count).toBe(17)
  })
})

describe('the mandatory Si-O sanity gate accepts forsterite and rejects the defective 1572966', () => {
  it('places every forsterite Si-O bond inside the 1.55-1.85 Å window', () => {
    for (const n of [[1, 1, 1], [2, 2, 2], [3, 3, 3]] as [number, number, number][]) {
      const lengths = siOBondLengths(supercell(n, true))
      expect(lengths.length).toBeGreaterThan(0)
      for (const d of lengths) {
        expect(d).toBeGreaterThanOrEqual(SI_O_GATE[0])
        expect(d).toBeLessThanOrEqual(SI_O_GATE[1])
      }
    }
  })

  it('rejects the defective Martian-analogue forsterite whose Si-O bonds are too short', () => {
    const text = readFileSync(DEFECTIVE, 'utf8')
    const result = parseCif(text, 'defective forsterite regression fixture')
    // The defect is a short Si-O distance, not a parse error: the file is internally
    // consistent and parses cleanly, so only the physical sanity gate catches it.
    expect(result.structure).not.toBeNull()
    expect(result.report.errors).toEqual([])
    const sc = buildSupercell(
      result.structure!.atoms,
      result.structure!.lattice,
      [1, 1, 1],
      true,
    )
    const lengths = siOBondLengths(sc)
    expect(lengths.length).toBe(20)
    const min = Math.min(...lengths)
    expect(min).toBeLessThan(SI_O_GATE[0])
    expect(min).toBeCloseTo(1.4787, 3)
    // The app-computed minimum matches the distance the defective file itself publishes.
    expect(text).toContain('1.4787(64)')
    expect(lengths.filter((d) => d < SI_O_GATE[0]).length).toBeGreaterThan(0)
  })

  it('separates the good source from the defective one by the gate, not by parse status', () => {
    const good = Math.min(...siOBondLengths(supercell([1, 1, 1], true)))
    const badText = readFileSync(DEFECTIVE, 'utf8')
    const bad = parseCif(badText, 'defective forsterite regression fixture').structure!
    const badMin = Math.min(
      ...siOBondLengths(buildSupercell(bad.atoms, bad.lattice, [1, 1, 1], true)),
    )
    expect(good).toBeGreaterThanOrEqual(SI_O_GATE[0])
    expect(badMin).toBeLessThan(SI_O_GATE[0])
    expect(good).toBeGreaterThan(badMin)
  })
})

describe('forsterite polyhedra are isolated SiO4 + MgO6, with no oxygen centres', () => {
  it('tallies {Mg6: 8, Si4: 4} by element in the 1x1x1 complete-surface core', () => {
    const sc = supercell([1, 1, 1], true)
    expect(sc.atoms.length).toBe(80)
    expect(sc.atoms.filter((a) => !a.boundary).length).toBe(28)
    expect(sc.bonds.length).toBe(127)
    const poly = corePolyhedra(sc)
    expect(poly.length).toBe(12)
    expect(tally(poly)).toStrictEqual({ Mg6: 8, Si4: 4 })
  })

  it('resolves the two Mg sites as 4 M1O6 + 4 M2O6 and 4 SiO4 by label', () => {
    const sc = supercell([1, 1, 1], true)
    expect(labelTally(sc, corePolyhedra(sc))).toStrictEqual({ Mg16: 4, Mg26: 4, Si4: 4 })
  })

  it('scales the core polyhedra with n^3 at 2x2x2 and 3x3x3', () => {
    const two = supercell([2, 2, 2], true)
    expect(two.atoms.filter((a) => !a.boundary).length).toBe(224)
    expect(tally(corePolyhedra(two))).toStrictEqual({ Mg6: 64, Si4: 32 })
    expect(labelTally(two, corePolyhedra(two))).toStrictEqual({ Mg16: 32, Mg26: 32, Si4: 32 })
    const three = supercell([3, 3, 3], true)
    expect(three.atoms.filter((a) => !a.boundary).length).toBe(756)
    expect(tally(corePolyhedra(three))).toStrictEqual({ Mg6: 216, Si4: 108 })
    expect(labelTally(three, corePolyhedra(three))).toStrictEqual({
      Mg16: 108,
      Mg26: 108,
      Si4: 108,
    })
  })

  it('never makes oxygen a centre, and every ligand vertex is oxygen', () => {
    for (const n of [[1, 1, 1], [3, 3, 3]] as [number, number, number][]) {
      const sc = supercell(n, true)
      const all = findPolyhedra(sc.atoms, sc.bonds)
      expect(all.some((p) => p.element === 'O')).toBe(false)
      for (const p of corePolyhedra(sc)) {
        expect(p.element === 'Mg' || p.element === 'Si').toBe(true)
        expect(p.vertices.length).toBe(p.element === 'Si' ? 4 : 6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
    }
  })

  it('keeps the SiO4 tetrahedra isolated: no Si-Si vertex sharing', () => {
    const sc = supercell([1, 1, 1], true)
    const si = corePolyhedra(sc).filter((p) => p.element === 'Si')
    expect(si.length).toBe(4)
    // Four isolated tetrahedra -> C(4,2) = 6 pairs, all sharing zero vertices.
    expect(sharingHistogram(si)).toStrictEqual({ '0': 6 })
  })

  it('shares MgO6 octahedra by corners and edges, never by faces', () => {
    const sc = supercell([1, 1, 1], true)
    const mg = corePolyhedra(sc).filter((p) => p.element === 'Mg')
    expect(mg.length).toBe(8)
    // 8 octahedra -> C(8,2) = 28 pairs: 17 isolated, 6 corner-sharing, 5 edge-sharing.
    const h = sharingHistogram(mg)
    expect(h).toStrictEqual({ '0': 17, '1': 6, '2': 5 })
    expect(h['3']).toBeUndefined()
  })

  it('truncates the display when completeSurface is off (documented existing behaviour)', () => {
    // With the surface incomplete the single cell loses ligands, so some Mg drop to
    // five coordination and no SiO4 survives. This is why every coordination claim
    // above is made on the complete-surface core, never on the truncated display.
    const one = supercell([1, 1, 1], false)
    expect(one.atoms.length).toBe(28)
    expect(one.bonds.length).toBe(49)
    expect(tally(corePolyhedra(one))).toStrictEqual({ Mg6: 1, Mg5: 2 })
    const three = supercell([3, 3, 3], false)
    expect(three.atoms.length).toBe(756)
    expect(three.bonds.length).toBe(1975)
    expect(tally(corePolyhedra(three))).toStrictEqual({ Mg6: 125, Mg5: 30, Si4: 72 })
  })
})

describe('forsterite topology: every core O is 1 Si + 3 Mg; Si CN4, Mg CN6', () => {
  const sc = supercell([1, 1, 1], true)
  const core = sc.atoms.map((a, i) => ({ a, i })).filter((x) => !x.a.boundary)

  it('gives every core O exactly three Mg and one Si neighbour', () => {
    const o = core.filter((x) => x.a.element === 'O')
    expect(o.length).toBe(16)
    for (const { i } of o) expect(allNeighbours(sc, i)).toEqual(['Mg', 'Mg', 'Mg', 'Si'])
  })

  it('gives every core Si exactly four oxygen ligands (CN4, never 3 or 5)', () => {
    const si = core.filter((x) => x.a.element === 'Si')
    expect(si.length).toBe(4)
    for (const { i } of si) expect(oxygenNeighbourCount(sc, i)).toBe(4)
    // The unfiltered neighbour list also carries three Mg contacts; those are not ligands.
    for (const { i } of si) expect(allNeighbours(sc, i)).toEqual(['Mg', 'Mg', 'Mg', 'O', 'O', 'O', 'O'])
  })

  it('gives every core Mg exactly six oxygen ligands (CN6, never 5 or 7)', () => {
    const mg = core.filter((x) => x.a.element === 'Mg')
    expect(mg.length).toBe(8)
    for (const { i } of mg) expect(oxygenNeighbourCount(sc, i)).toBe(6)
  })

  it('holds the same topology in the 3x3x3 complete-surface core', () => {
    const big = supercell([3, 3, 3], true)
    const bigCore = big.atoms.map((a, i) => ({ a, i })).filter((x) => !x.a.boundary)
    for (const { a, i } of bigCore) {
      if (a.element === 'O') expect(allNeighbours(big, i)).toEqual(['Mg', 'Mg', 'Mg', 'Si'])
      if (a.element === 'Si') expect(oxygenNeighbourCount(big, i)).toBe(4)
      if (a.element === 'Mg') expect(oxygenNeighbourCount(big, i)).toBe(6)
    }
  })
})

describe('forsterite renders within the atom cap at 1x/2x/3x', () => {
  it('displays 80 / 421 / 1190 atoms, all below the 2400-instance cap', () => {
    const expected: [number, number, number][] = [
      [1, 80, 28],
      [2, 421, 224],
      [3, 1190, 756],
    ]
    for (const [n, displayed, coreCount] of expected) {
      const sc = supercell([n, n, n], true)
      expect(sc.atoms.length).toBe(displayed)
      expect(sc.atoms.filter((a) => !a.boundary).length).toBe(coreCount)
      expect(sc.atoms.length).toBeLessThan(ATOM_INSTANCE_BUDGET)
    }
  })

  it('keeps the core composition equal to n^3 x Mg8Si4O16', () => {
    for (const n of [1, 2, 3]) {
      const sc = supercell([n, n, n], true)
      const counts: Record<string, number> = {}
      for (const a of sc.atoms.filter((x) => !x.boundary)) {
        counts[a.element] = (counts[a.element] ?? 0) + 1
      }
      expect(counts).toEqual({ Mg: 8 * n ** 3, Si: 4 * n ** 3, O: 16 * n ** 3 })
    }
  })
})

describe('the parser rejects corrupted forsterite symmetry and never assumes P1', () => {
  it('accepts the unmutated datablock as a positive control', () => {
    const r = parseCif(BUNDLED_FORSTERITE_CIF, 'positive control')
    expect(r.structure).not.toBeNull()
    expect(r.report.errors).toEqual([])
    expect(r.structure!.symmetryOperations.length).toBe(8)
  })

  it('rejects a wrong International Tables number that contradicts the H-M symbol', () => {
    // Drop the Hall symbol so the IT number drives resolution, then declare #63
    // (Cmcm, 16 operations) while the H-M symbol still says Pbnm (#62, 8 operations).
    const mutated = BUNDLED_FORSTERITE_CIF.replace(
      /_symmetry_space_group_name_Hall\s+'-P 2c 2ab'\n/,
      '',
    ).replace(/_space_group_IT_number\s+62/, '_space_group_IT_number 63')
    const r = parseCif(mutated, 'wrong IT number 63')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /resolves to space group 62/.test(e))).toBe(true)
    expect(r.report.errors.some((e) => /International Tables number is 63/.test(e))).toBe(true)
    expect(
      r.report.errors.some((e) => /Symmetry operation count \(8\) is not valid for space group 63/.test(e)),
    ).toBe(true)
  })

  it('rejects an incomplete symmetry-operation list (2 of 8)', () => {
    const mutated = BUNDLED_FORSTERITE_CIF.replace(
      SYMOP_BLOCK,
      'loop_\n_space_group_symop_operation_xyz\nx,y,z\n-x,-y,-z\n',
    )
    const r = parseCif(mutated, 'incomplete symops 2 of 8')
    expect(r.structure).toBeNull()
    expect(
      r.report.errors.some((e) => /Symmetry operation count \(2\) is not valid for space group 62/.test(e)),
    ).toBe(true)
  })

  it('refuses to assume P1 when no symops and no resolvable space group remain', () => {
    const mutated = BUNDLED_FORSTERITE_CIF.replace(
      /_symmetry_space_group_name_Hall\s+'-P 2c 2ab'\n/,
      '',
    )
      .replace(/_symmetry_space_group_name_H-M\s+'P b n m'\n/, '')
      .replace(/_space_group_IT_number\s+62\n/, '')
      .replace(SYMOP_BLOCK, '')
    const r = parseCif(mutated, 'no symops no space group')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /refusing to assume P1/i.test(e))).toBe(true)
  })

  it('rejects Pnma operations applied to Pbnm coordinates (composition + clash)', () => {
    // Both settings are #62 with 8 closed operations, so the symmetry check alone
    // passes; the wrong setting mis-places the atoms and is caught by the cell
    // contents and the physical clash check instead.
    const pnma = resolveSpaceGroup({ itNumber: 62, hm: 'P n m a', hall: null })
    expect(pnma).not.toBeNull()
    expect(pnma!.number).toBe(62)
    const pnmaBlock =
      'loop_\n_space_group_symop_operation_xyz\n' + pnma!.operations.join('\n') + '\n'
    const mutated = BUNDLED_FORSTERITE_CIF.replace(SYMOP_BLOCK, pnmaBlock)
    const r = parseCif(mutated, 'Pnma ops on Pbnm coords')
    expect(r.structure).toBeNull()
    expect(r.report.errors.some((e) => /Cell contents for Si/.test(e))).toBe(true)
    expect(r.report.errors.some((e) => /physically impossible clash/.test(e))).toBe(true)
    expect(r.report.errors.some((e) => /0\.447/.test(e))).toBe(true)
  })
})

describe('forsterite provenance carries all ten experimental disclosures', () => {
  const p = buildForsteriteRecord().structure.provenance
  const d = p.detail!

  it('is classified experimental and attributed to Smyth & Hazen (1973)', () => {
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('smyth1973')
    expect(p.source).toBe('COD 9000319 · AMCSD 0000328')
    expect(d).toContain('Smyth & Hazen (1973)')
    expect(d).toContain('American Mineralogist 58, 588–593')
    expect(d).toMatch(/single-crystal X-ray/i)
    expect(referenceById('smyth1973')).toBeDefined()
  })

  it('records the COD revision, AMCSD origin and retrieval date', () => {
    expect(d).toContain('COD 9000319')
    expect(d).toContain('AMCSD 0000328')
    expect(d).toContain('revision 303136')
    expect(d).toContain('2025-11-01')
  })

  it('discloses the synthetic melt-grown specimen, its supplier and the MnO trace', () => {
    expect(d).toMatch(/Union Carbide/)
    expect(d).toMatch(/A\. Duba/)
    expect(d).toContain('0.16 wt% MnO')
    expect(d).toMatch(/grown from a melt/)
    expect(d).toContain('"Synthetic"')
  })

  it('discloses that occupancy 1.000 is an assumed default, not a measurement', () => {
    expect(d).toMatch(/no _atom_site_occupancy column/)
    expect(d).toContain('occupancy 1.000')
    expect(d).toMatch(/assumed default/)
  })

  it('carries the six isotropic U values and the publication B factors, inventing no anisotropy', () => {
    for (const u of ['0.00329', '0.00279', '0.00101', '0.00342', '0.00304']) {
      expect(d).toContain(u)
    }
    expect(d).toMatch(/uij stays null/)
    expect(d).toMatch(/no anisotropic tensor is invented/)
    expect(d).toContain('0.26(1)')
    expect(d).toContain('0.22(1)')
    expect(d).toContain('0.08(1)')
    expect(d).toContain('8π²')
  })

  it('curates R = 0.048 from the publication, never from a CIF tag', () => {
    expect(d).toContain('R = 0.048')
    expect(d).toContain('956 observations')
    expect(d).toMatch(/no _refine_ls_R_factor tag/)
    expect(d).toMatch(/curated from the publication/)
    expect(BUNDLED_FORSTERITE_CIF).not.toContain('_refine_ls_R_factor')
  })

  it('curates the Wyckoff assignments and reads none from the bytes', () => {
    expect(d).toMatch(/Mg1 4a/)
    expect(d).toMatch(/Mg2\/Si\/O1\/O2 4c/)
    expect(d).toMatch(/O3 8d/)
    expect(d).toMatch(/wyckoff stays null/)
    expect(d).toMatch(/not read from the bytes/)
  })

  it('discloses the cell esds of about one part per thousand and invents none', () => {
    expect(d).toMatch(/one part per thousand/)
    expect(d).toMatch(/no parenthetical esds/)
    expect(BUNDLED_FORSTERITE_CIF).not.toMatch(/4\.756\(/)
  })

  it('parses T = 298.15 K and infers no pressure', () => {
    expect(d).toContain('T = 298.15 K')
    expect(d).toMatch(/no _diffrn_ambient_pressure tag/)
    expect(d).toMatch(/no pressure is inferred/)
  })

  it('distinguishes reported, derived, assumed and curated quantities', () => {
    expect(d).toMatch(/reported diffraction density/)
    expect(d).toContain('recomputes 3.2191')
    expect(d).toContain('M = 140.691')
    expect(d).toMatch(/densityMeasured is null/)
    expect(d).toMatch(/assumed default/)
    expect(d).toMatch(/curated/)
  })

  it('states that COD 9000535 (hortonolite) is not the source', () => {
    expect(d).toMatch(/COD 9000535 is not used/)
    expect(d).toMatch(/hortonolite/)
    expect(d).toMatch(/end-member determination/)
  })

  it('reports the classifier result with no override', () => {
    expect(d).toMatch(/classifier returns experimental/)
    expect(d).toMatch(/no override/)
  })
})

describe('forsterite identity is distinct from the other seven bundled minerals', () => {
  it('uses its own id, name, formula and accent', () => {
    const r = buildForsteriteRecord()
    const others = [
      buildQuartzRecord(),
      buildHaliteRecord(),
      buildCalciteRecord(),
      buildBerylRecord(),
      buildRutileRecord(),
      buildGypsumRecord(),
      buildPyriteRecord(),
    ]
    expect(r.id).toBe('forsterite')
    expect(r.name).toBe('Forsterite')
    expect(r.formula).toBe('Mg2SiO4')
    expect(r.accent).toBe(FORSTERITE_ACCENT)
    expect(r.bundled).toBe(true)
    expect(r.schemaVersion).toBe('1.0.0')
    const all = [r, ...others]
    expect(new Set(all.map((m) => m.id)).size).toBe(8)
    expect(new Set(all.map((m) => m.accent)).size).toBe(8)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(8)
  })

  it('does not inherit any other mineral’s curated block', () => {
    const r = buildForsteriteRecord()
    expect(r.properties).toBe(FORSTERITE_PROPERTIES)
    expect(r.geology).toBe(FORSTERITE_GEOLOGY)
    expect(r.raman).toBeNull()
  })
})

describe('curated forsterite properties are the handbook values', () => {
  const p = FORSTERITE_PROPERTIES

  it('separates all four densities by meaning', () => {
    expect(p.density.value).toContain('3.275')
    expect(p.density.value).toContain('3.271')
    expect(p.density.value).toContain('measured')
    expect(p.density.value).toContain('calculated')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-forsterite')
    expect(p.density.note).toContain('3.219')
    expect(p.density.note).toContain('3.2191')
    expect(p.density.note).toContain('4.7540')
    expect(p.density.note).toContain('4.756')
    // The handbook's own D(calc.) is inconsistent with its own quoted cell.
    expect(p.density.note).toContain('289.92')
    expect(p.density.note).toContain('3.223')
  })

  it('quotes an app-computed density the app actually produces from the bundled cell', () => {
    const s = buildForsteriteRecord().structure
    const rho = densityFromCell(s.z!, molarMass('Mg2SiO4'), s.volume)
    expect(rho.toFixed(4)).toBe('3.2191')
    expect(Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!).toBeLessThan(
      CONSISTENCY_TOLERANCES.density_rel_warn,
    )
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('7')
    expect(p.luster.value).toBe('Vitreous')
    expect(p.streak.value).toBe('White')
    expect(p.fracture.value).toBe('Conchoidal')
    expect(p.cleavage.value).toBe('{010}, {100}, imperfect')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Transparent to translucent')
  })

  it('reports the biaxial (+) optics with the recovered Greek symbols', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical character')).toBe('Biaxial (+)')
    expect(byLabel.get('Refractive index nα')).toBe('1.635')
    expect(byLabel.get('Refractive index nβ')).toBe('1.651')
    expect(byLabel.get('Refractive index nγ')).toBe('1.670')
    expect(byLabel.get('2V (measured)')).toBe('82°')
    expect(byLabel.get('Orientation')).toBe('X = b; Y = c; Z = a')
    expect(byLabel.get('Dispersion')).toBe('r > v')
    expect(byLabel.get('Color')).toBe(
      'Green, yellowish, lemon-yellow, white, grayish, blue-gray; colorless in thin section',
    )
    expect(p.optical.length).toBe(8)
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-forsterite')).toBe(true)
  })

  it('derives no birefringence or pleochroism the entry does not report', () => {
    const labels = p.optical.map((o) => o.label.toLowerCase())
    for (const absent of ['birefringence', 'pleochroism']) {
      expect(labels.some((l) => l.includes(absent))).toBe(false)
    }
    const twoV = p.optical.find((o) => o.label === '2V (measured)')!
    expect(twoV.note).toMatch(/no birefringence/i)
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-forsterite')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('does not infer piezoelectricity from the centrosymmetric point group', () => {
    expect(p.piezoelectric.value).not.toMatch(/^(Yes|No)$/i)
    expect(p.piezoelectric.provenance.detail).toMatch(/2\/m/)
  })

  it('carries no oxidation states and no bond-order analysis', () => {
    expect(p.oxidationStates).toEqual([])
    expect(p.bonding.provenance.detail).toMatch(/bond-order or bond-valence analysis/)
  })

  it('does not import the Fe-bearing Mogok analysis as the record composition', () => {
    const text = JSON.stringify(p)
    for (const specimen of ['41.72', '57.83', '(Mg2.02Fe0.02)']) {
      expect(text).not.toContain(specimen)
    }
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

describe('forsterite geology contains only what the handbook reports', () => {
  const g = FORSTERITE_GEOLOGY

  it('names ringwoodite and wadsleyite as the only Mg2SiO4 trimorphs', () => {
    expect(g.polymorphs.map((x) => [x.name, x.formula])).toEqual([
      ['Ringwoodite', 'Mg2SiO4'],
      ['Wadsleyite', 'Mg2SiO4'],
    ])
    for (const poly of g.polymorphs) expect(poly.stability).toMatch(/not reported/i)
    // Fayalite and tephroite are series members (different composition), not polymorphs.
    expect(JSON.stringify(g.polymorphs)).not.toMatch(/fayalite|tephroite/i)
    expect(g.formation).toMatch(/fayalite/i)
    expect(g.formation).toMatch(/tephroite/i)
    expect(g.formation).toMatch(/olivine group/i)
    expect(g.formation).toMatch(/trimorphous/i)
  })

  it('leaves varieties and uses empty because the entry has no such sections', () => {
    expect(g.varieties).toEqual([])
    expect(g.uses).toEqual([])
    expect(g.provenance.detail).toMatch(/varieties/i)
  })

  it('leaves the stability field unknown and never borrows the SiO2 diagram', () => {
    expect(g.stabilityNote.value).toBe(NOT_REPORTED)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(JSON.stringify(g)).not.toMatch(/hemley/i)
    expect(JSON.stringify(g)).not.toMatch(/α-quartz|β-quartz|tridymite|cristobalite|coesite|stishovite/i)
  })

  it('reports the handbook occurrence settings and association list', () => {
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/mafic/i)
    expect(text).toMatch(/ultramafic/i)
    expect(text).toMatch(/thermally metamorphosed/i)
    expect(text).toMatch(/dolomitic/i)
    for (const assoc of ['enstatite', 'plagioclase', 'phlogopite', 'magnetite', 'chromite', 'antigorite', 'dolomite', 'brucite', 'diopside', 'corundum', 'amphiboles', 'calcite', 'spinel', 'augite']) {
      expect(text.toLowerCase()).toContain(assoc)
    }
  })

  it('reports the handbook habit and twinning', () => {
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/17 cm/)
    expect(text).toMatch(/striations parallel to elongation/)
    expect(text).toMatch(/wedge-shaped terminations/)
    expect(text).toMatch(/Twinning on \{100\}, \{011\}, \{012\}/)
  })

  it('names only handbook localities, with the recovered Møre ø', () => {
    expect(g.localities.length).toBe(12)
    const names = g.localities.map((l) => `${l.name} ${l.note}`).join(' ')
    for (const place of ['Monte Somma', 'Vesuvius', 'Ojamo', 'Lohja', 'Finland', 'Møre', 'Kovdor', 'Kola', 'Zlatoust', 'Itkul', 'Forstberg', 'Eifel', 'Peridot Mesa', 'San Carlos', 'Buell Park', 'Mogok', 'Pyaung Gaung', 'Sapat', 'Naran', 'Kingiti', 'Zabargad', 'Red Sea']) {
      expect(names).toContain(place)
    }
    expect(names).toContain('ICDD 7-74')
    // The Mogok chemical analysis is recorded as a locality note, not as the composition.
    expect(names).toContain('41.72')
    expect(names).toContain('57.83')
    expect(names).toContain('(Mg2.02Fe0.02)')
  })

  it('attributes the whole block to the handbook forsterite entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-forsterite')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })
})

describe('forsterite source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const r = buildForsteriteRecord()
    for (const id of r.sources) expect(referenceById(id)).toBeDefined()
    expect(r.sources).toEqual(['smyth1973', 'hom-forsterite', 'warr2021'])
  })

  it('does not reuse another mineral’s specific entries', () => {
    const r = buildForsteriteRecord()
    for (const id of ['hom', 'hom-pyrite', 'hom-halite', 'hom-calcite', 'hom-beryl', 'hom-rutile', 'mcdougall2022', 'levien1980', 'hemley1994', 'finger1978', 'sato1987', 'li2024', 'markgraf1985', 'hazen1986', 'meagher1979', 'henry2009']) {
      expect(r.sources).not.toContain(id)
    }
  })

  it('points the structure reference at the COD CIF and the handbook at its PDF', () => {
    expect(referenceById('smyth1973')!.url).toBe('https://www.crystallography.net/cod/9000319.cif')
    expect(referenceById('hom-forsterite')!.url).toBe('https://www.handbookofmineralogy.org/pdfs/forsterite.pdf')
    expect(referenceById('smyth1973')!.citation).toMatch(/Smyth/)
    expect(referenceById('smyth1973')!.citation).toMatch(/1973/)
    expect(referenceById('hom-forsterite')!.citation).toMatch(/Handbook of Mineralogy/)
  })

  it('cites the IMA-CNMNC symbol Fo and the olivine-group relatives', () => {
    const warr = referenceById('warr2021')!
    expect(warr.usedFor).toMatch(/Forsterite/)
    expect(warr.usedFor).toMatch(/\bFo\b/)
    expect(warr.usedFor).toMatch(/Ringwoodite/)
    expect(warr.usedFor).toMatch(/Wadsleyite/)
    expect(warr.usedFor).toMatch(/Fayalite/)
    expect(warr.usedFor).toMatch(/Tephroite/)
  })

  it('records that the structure source supports no spectroscopy and excludes 9000535', () => {
    const smyth = referenceById('smyth1973')!
    expect(smyth.usedFor).toMatch(/spectroscopy/i)
    expect(smyth.usedFor).toMatch(/R = 0\.048/)
    expect(smyth.usedFor).toMatch(/COD 9000535 is not used/)
  })

  it('discloses that the handbook PDF is not bundled and omits several sections', () => {
    const hom = referenceById('hom-forsterite')!
    expect(hom.usedFor).toMatch(/varieties/i)
    expect(hom.usedFor).toMatch(/not bundled/i)
  })
})

describe('the planned-mineral list no longer offers forsterite', () => {
  it('keeps exactly Fluorite and Corundum in that order', () => {
    expect(PLANNED_MINERALS.map((p) => p.name)).toEqual(['Fluorite', 'Corundum'])
    expect(PLANNED_MINERALS.map((p) => p.formula)).toEqual(['CaF2', 'Al2O3'])
  })

  it('leaves no planned species that is already bundled', () => {
    const bundled = [
      buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(),
      buildBerylRecord(), buildRutileRecord(), buildGypsumRecord(),
      buildPyriteRecord(), buildForsteriteRecord(),
    ]
    const names = new Set(bundled.map((m) => m.name))
    const formulas = new Set(bundled.map((m) => m.formula))
    for (const p of PLANNED_MINERALS) {
      expect(names.has(p.name)).toBe(false)
      expect(formulas.has(p.formula)).toBe(false)
    }
  })
})