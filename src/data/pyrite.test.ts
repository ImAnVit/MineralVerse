import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { cellVolume, PARSER_TOLERANCES } from '../lib/cif'
import { CONSISTENCY_TOLERANCES } from '../lib/validate'
import { checkClosure, parseSymop } from '../lib/symmetry'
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
  buildGypsumRecord,
  buildHaliteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  buildPyriteRecord,
  BUNDLED_PYRITE_CIF,
} from './library'
import { PYRITE_ACCENT, PYRITE_GEOLOGY, PYRITE_PROPERTIES } from './pyrite'
import { PLANNED_MINERALS } from './quartz'

const FIXTURE = join(
  __dirname,
  '../lib/__fixtures__/cif/pyrite-FeS2-NEW5minmill-phase_0.derivative.cif',
)
// Independently computed from the downloaded bytes with sha256sum, not from the app.
const PYRITE_SHA = '218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2'
const ORIGINAL_SHA = '9650df5dfc6bf7ff094de2deadbef4e874076bf2d6bb7608bae3156cf6d23f28'
const ORIGINAL_URL =
  'https://pmc.ncbi.nlm.nih.gov/articles/instance/9721321/bin/j-55-01572-sup8.cif'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy pyrite entry.'

function supercell(n: [number, number, number], complete: boolean): SupercellResult {
  const s = buildPyriteRecord().structure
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

function neighbours(sc: SupercellResult, index: number): string[] {
  return sc.bonds
    .filter((b) => b.a === index || b.b === index)
    .map((b) => sc.atoms[b.a === index ? b.b : b.a].element)
    .sort()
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

describe('the bundled pyrite CIF is an extracted datablock, not a publisher original', () => {
  it('is byte-identical to the corpus fixture', () => {
    expect(BUNDLED_PYRITE_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_PYRITE_CIF)).toBe(PYRITE_SHA)
    expect(buildPyriteRecord().structure.provenance.sha256).toBe(PYRITE_SHA)
  })

  it('preserves the CRLF line endings of the original source slice', () => {
    // Converting to LF would change the hash and break byte-identity with the source.
    expect(BUNDLED_PYRITE_CIF).toContain('\r\n')
    expect(BUNDLED_PYRITE_CIF.replace(/\r\n/g, '')).not.toContain('\n')
    expect(BUNDLED_PYRITE_CIF.length).toBe(4618)
  })

  it('is the pyrite phase datablock of the eight-block GSAS-II supplement', () => {
    expect(BUNDLED_PYRITE_CIF.startsWith('data_NEW5minmill_phase_0')).toBe(true)
    expect(BUNDLED_PYRITE_CIF).toContain('_pd_block_id')
    expect(BUNDLED_PYRITE_CIF).toContain('2021-08-04T18:39|NEW5minmill|phase_0|McDougallHamish')
    expect(BUNDLED_PYRITE_CIF).toContain('_pd_phase_name  FeS2')
    // None of the other seven datablocks was carried across.
    for (const block of ['_publ', '_overall', '_phase_1', '_phase_2', '_phase_3', '_phase_4', '_pwd_0']) {
      expect(BUNDLED_PYRITE_CIF).not.toContain(`data_NEW5minmill${block}`)
    }
  })

  it('is not the 353,526-byte original, which stays outside the bundle', () => {
    expect(BUNDLED_PYRITE_CIF.length).not.toBe(353526)
    expect(BUNDLED_PYRITE_CIF).not.toContain('_diffrn_ambient_temperature')
    expect(BUNDLED_PYRITE_CIF).not.toContain('_refine_ls_goodness_of_fit_all')
    expect(BUNDLED_PYRITE_CIF).not.toContain('_pd_phase_mass_%')
  })

  it('has no header licence or retrieval comment, so neither can be extracted', () => {
    expect(BUNDLED_PYRITE_CIF).not.toMatch(/^#/)
    expect(BUNDLED_PYRITE_CIF).not.toContain('Creative Commons')
    expect(BUNDLED_PYRITE_CIF).not.toContain('#$Date:')
  })

  it('records the original artifact, its checksum and the exact byte range in provenance', () => {
    const p = buildPyriteRecord().structure.provenance
    const detail = p.detail!
    expect(detail).toContain('j-55-01572-sup8.cif')
    expect(detail).toContain(ORIGINAL_SHA)
    expect(detail).toContain('353526')
    expect(detail).toContain('[6072, 10690)')
    expect(detail).toMatch(/189/)
    expect(detail).toMatch(/330/)
    expect(detail).toMatch(/extracted datablock/i)
    expect(detail).toMatch(/eight datablocks/i)
    expect(p.sourceUrl).toBe(ORIGINAL_URL)
    expect(p.fileName).toBe('pyrite.cif')
    expect(p.sourceId).toBe('NEW5minmill_phase_0')
  })
})

describe('the pyrite structure is the refined 5-minute-milled determination', () => {
  const s = buildPyriteRecord().structure

  it('parses without errors or warnings', () => {
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
    expect(s.rawCif).toBe(BUNDLED_PYRITE_CIF)
  })

  it('reports the experimental cubic cell, not the handbook cell', () => {
    expect(s.lattice).toEqual({
      a: 5.41973,
      b: 5.41973,
      c: 5.41973,
      alpha: 90,
      beta: 90,
      gamma: 90,
    })
    expect(s.volume).toBe(159.1963)
    expect(s.crystalSystem).toBe('cubic')
    // The handbook lists a = 5.4179(11) Å; it is never substituted for the refinement.
    expect(s.lattice.a).not.toBe(5.4179)
    expect(BUNDLED_PYRITE_CIF).toContain('_cell_length_a  5.419730(29)')
    expect(BUNDLED_PYRITE_CIF).toContain('_cell_volume  159.1963(26)')
  })

  it('recomputes the cell volume within the parser tolerance', () => {
    const recomputed = cellVolume(s.lattice)
    expect(Math.abs(recomputed - s.volume) / s.volume).toBeLessThan(
      PARSER_TOLERANCES.cell_volume_rel_warn,
    )
    expect(recomputed).toBeCloseTo(159.196294, 5)
  })

  it('reports P a -3 (#205), Z = 4 and the ideal FeS2 formula', () => {
    expect(s.spaceGroupName).toBe('P a -3')
    expect(s.spaceGroupNumber).toBe(205)
    expect(s.z).toBe(4)
    expect(BUNDLED_PYRITE_CIF).toContain('_cell_formula_units_Z  4')
    expect(BUNDLED_PYRITE_CIF).toContain('_chemical_formula_sum  "Fe S2"')
    expect(buildPyriteRecord().formula).toBe('FeS2')
  })

  it('keeps the two reported asymmetric sites verbatim', () => {
    expect(s.sites.map((x) => [x.label, x.element, x.fract, x.occupancy, x.multiplicity])).toEqual([
      ['Fe1', 'Fe', [0, 0, 0], 1, 4],
      ['S2', 'S', [0.38533, 0.38533, 0.38533], 1, 8],
    ])
    expect(BUNDLED_PYRITE_CIF).toContain('0.38533(11)')
  })

  it('reads occupancy 1.000 from the file, where it is fixed and not refined', () => {
    expect(BUNDLED_PYRITE_CIF).toContain('_atom_site_occupancy')
    expect(BUNDLED_PYRITE_CIF).toContain('1.000      Uiso 0.0079(3)  4')
    expect(BUNDLED_PYRITE_CIF).toContain('1.000      Uiso 0.0097(3)  8')
    expect(s.sites.every((x) => x.occupancy === 1)).toBe(true)
  })

  it('leaves uij null because the file reports isotropic ADPs only', () => {
    expect(BUNDLED_PYRITE_CIF).toContain('_atom_site_adp_type')
    expect(BUNDLED_PYRITE_CIF).not.toContain('_atom_site_aniso_U_')
    expect(s.sites.every((x) => x.uij === null)).toBe(true)
    // The refined Uiso values survive in rawCif and are carried as curated metadata.
    expect(BUNDLED_PYRITE_CIF).toContain('_atom_site_U_iso_or_equiv')
    expect(s.provenance.detail).toContain('0.0079(3)')
    expect(s.provenance.detail).toContain('0.0097(3)')
    expect(s.provenance.detail).toMatch(/uij/)
    expect(s.provenance.detail).toMatch(/null/)
  })

  it('leaves wyckoff null and carries 4a / 8c as curated metadata', () => {
    expect(s.sites.every((x) => x.wyckoff === null)).toBe(true)
    expect(BUNDLED_PYRITE_CIF).not.toContain('_atom_site_Wyckoff_symbol')
    expect(s.provenance.detail).toMatch(/4a/)
    expect(s.provenance.detail).toMatch(/8c/)
  })

  it('expands two sites to 12 atoms: Fe4 S8 = 4 x FeS2', () => {
    const counts: Record<string, number> = {}
    for (const a of s.atoms) counts[a.element] = (counts[a.element] ?? 0) + 1
    expect(s.atoms.length).toBe(12)
    expect(counts).toEqual({ Fe: 4, S: 8 })
    expect(s.z! * 1).toBe(counts.Fe)
    expect(s.z! * 2).toBe(counts.S)
  })

  it('keeps the diffraction density and invents no measured density', () => {
    expect(s.densityDiffraction).toBe(5.0054)
    expect(s.densityMeasured).toBeNull()
    expect(BUNDLED_PYRITE_CIF).toContain('_exptl_crystal_density_meas        ?')
  })

  it('agrees with the app-computed density inside both validator tolerances', () => {
    const rho = densityFromCell(s.z!, molarMass('FeS2'), s.volume)
    expect(molarMass('FeS2')).toBeCloseTo(119.965, 4)
    expect(rho.toFixed(5)).toBe('5.00531')
    const rel = Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_warn)
    expect(rel).toBeLessThan(CONSISTENCY_TOLERANCES.density_rel_error)
    expect(rel).toBeLessThan(0.0001)
  })

  it('leaves conditions null because the ambient tags live in another datablock', () => {
    expect(BUNDLED_PYRITE_CIF).toContain('_cell_measurement_temperature     300')
    expect(BUNDLED_PYRITE_CIF).not.toContain('_diffrn_ambient_temperature')
    expect(BUNDLED_PYRITE_CIF).not.toContain('_diffrn_ambient_pressure')
    expect(s.conditions).toBeNull()
    // T and P are curated from the publication, never presented as parsed conditions.
    expect(s.provenance.detail).toContain('300 K')
    expect(s.provenance.detail).toContain('100 kPa')
    expect(s.provenance.detail).toMatch(/conditions/)
  })

  it('asserts no sample origin, because the file reports it as unknown', () => {
    expect(BUNDLED_PYRITE_CIF).toContain('_chemical_compound_source         ?')
    expect(s.provenance.detail).toMatch(/origin/i)
  })
})

describe('pyrite symmetry is complete and closed', () => {
  const s = buildPyriteRecord().structure

  it('lists 24 operations, all distinct and all parseable', () => {
    expect(s.symmetryOperations.length).toBe(24)
    expect(new Set(s.symmetryOperations).size).toBe(24)
    const ops = s.symmetryOperations.map((o) => parseSymop(o))
    expect(ops.every((o) => o !== null)).toBe(true)
  })

  it('passes closure and contains the identity', () => {
    const ops = s.symmetryOperations
      .map((o) => parseSymop(o))
      .filter((o): o is NonNullable<typeof o> => o !== null)
    expect(checkClosure(ops)).toEqual({ closed: true, hasIdentity: true })
    expect(s.symmetryOperations).toContain('x,y,z')
    expect(s.symmetryOperations).toContain('-x,-y,-z')
  })
})

describe('pyrite geometry reproduces the published Fe-S and S-S distances', () => {
  const sc = supercell([1, 1, 1], true)

  it('detects Fe-S bonds at 2.2658 Å and the S-S dumbbell at 2.1529 Å', () => {
    const feS = sc.bonds.filter(
      (b) =>
        [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('-') === 'Fe-S',
    )
    const sS = sc.bonds.filter(
      (b) => sc.atoms[b.a].element === 'S' && sc.atoms[b.b].element === 'S',
    )
    expect(feS.length).toBe(39)
    expect(sS.length).toBe(7)
    for (const b of feS) expect(b.length).toBeCloseTo(2.2658, 4)
    for (const b of sS) expect(b.length).toBeCloseTo(2.1529, 4)
    // The file's own _geom_bond loop reports the same two distances.
    expect(BUNDLED_PYRITE_CIF).toContain('2.26580(16)')
    expect(BUNDLED_PYRITE_CIF).toContain('2.1528(7)')
  })

  it('creates no Fe-Fe bond: the nearest Fe-Fe contact exceeds the cutoff', () => {
    expect(bondKinds(sc)['Fe-Fe']).toBeUndefined()
    expect(bondCutoff('Fe', 'Fe')).toBeCloseTo(3.3, 6)
    // UnitCellAtom carries fractional coordinates only; the real supercell
    // builder supplies the Cartesian positions used for the distance check.
    const fe = supercell([1, 1, 1], false).atoms.filter((a) => a.element === 'Fe')
    expect(fe.length).toBe(4)
    let min = Infinity
    for (let i = 0; i < fe.length; i++) {
      for (let j = i + 1; j < fe.length; j++) {
        min = Math.min(min, Math.hypot(...fe[i].cart.map((x, k) => x - fe[j].cart[k])))
      }
    }
    // a/sqrt(2) = 3.83233 Å, well beyond (1.32 + 1.32) x 1.25 = 3.3 Å.
    expect(min).toBeCloseTo(3.83233, 4)
    expect(min).toBeGreaterThan(bondCutoff('Fe', 'Fe'))
  })

  it('gives every core Fe exactly six S neighbours', () => {
    const fe = sc.atoms.map((a, i) => ({ a, i })).filter((x) => !x.a.boundary && x.a.element === 'Fe')
    expect(fe.length).toBe(4)
    for (const { i } of fe) expect(neighbours(sc, i)).toEqual(['S', 'S', 'S', 'S', 'S', 'S'])
  })

  it('gives every core S exactly three Fe neighbours and one S neighbour', () => {
    const su = sc.atoms.map((a, i) => ({ a, i })).filter((x) => !x.a.boundary && x.a.element === 'S')
    expect(su.length).toBe(8)
    for (const { i } of su) expect(neighbours(sc, i)).toEqual(['Fe', 'Fe', 'Fe', 'S'])
  })

  it('keeps the published angle statistics of the distorted octahedron', () => {
    const stats = geometryStats(sc.atoms, sc.bonds)
    const feS = stats.bondStats.find((b) => b.pair === 'Fe–S')!
    const sS = stats.bondStats.find((b) => b.pair === 'S–S')!
    expect(feS.count).toBe(39)
    expect(feS.mean).toBeCloseTo(2.26579, 5)
    expect(sS.count).toBe(7)
    expect(sS.mean).toBeCloseTo(2.15287, 5)
    const sFeS = stats.angleStats.find((a) => a.label === 'S–Fe–S')!
    expect(sFeS.min).toBeCloseTo(85.685, 3)
    expect(sFeS.max).toBeCloseTo(180, 6)
    expect(stats.angleStats.find((a) => a.label === 'Fe–S–Fe')!.mean).toBeCloseTo(115.492, 3)
    expect(stats.angleStats.find((a) => a.label === 'Fe–S–S')!.mean).toBeCloseTo(102.44, 3)
  })
})

describe('pyrite polyhedra are FeS6 only, corner-sharing, with no sulfur centres', () => {
  it('tallies exactly {Fe6: 4} in the 1x1x1 core with complete surface', () => {
    const sc = supercell([1, 1, 1], true)
    expect(sc.atoms.length).toBe(39)
    expect(sc.atoms.filter((a) => !a.boundary).length).toBe(12)
    expect(sc.bonds.length).toBe(46)
    expect(tally(corePolyhedra(sc))).toStrictEqual({ Fe6: 4 })
  })

  it('tallies exactly {Fe6: 108} in the 3x3x3 core with complete surface', () => {
    const sc = supercell([3, 3, 3], true)
    expect(sc.atoms.length).toBe(549)
    expect(sc.atoms.filter((a) => !a.boundary).length).toBe(324)
    expect(sc.bonds.length).toBe(954)
    expect(tally(corePolyhedra(sc))).toStrictEqual({ Fe6: 4 * 27 })
  })

  it('never makes sulfur a centre, even though it has four neighbours', () => {
    for (const n of [[1, 1, 1], [3, 3, 3]] as [number, number, number][]) {
      const sc = supercell(n, true)
      const all = findPolyhedra(sc.atoms, sc.bonds)
      expect(all.some((p) => p.element === 'S')).toBe(false)
      for (const p of corePolyhedra(sc)) {
        expect(p.element).toBe('Fe')
        expect(p.vertices.length).toBe(6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('S')
      }
    }
  })

  it('makes every FeS6 a trigonally distorted octahedron, not regular and not tetrahedral', () => {
    const sc = supercell([1, 1, 1], true)
    const poly = corePolyhedra(sc)
    expect(poly.length).toBe(4)
    for (const p of poly) {
      expect(p.vertices.length).toBe(6)
      const vecs = p.vertices.map(
        (v) => [v[0] - p.center[0], v[1] - p.center[1], v[2] - p.center[2]] as Vec3,
      )
      const lengths = vecs.map((v) => Math.hypot(...v))
      // All six Fe-S bonds are equal: the distortion is angular, not radial.
      for (const d of lengths) expect(d).toBeCloseTo(2.26579, 5)
      const angles: number[] = []
      for (let i = 0; i < 6; i++) {
        for (let j = i + 1; j < 6; j++) {
          const u = vecs[i]
          const v = vecs[j]
          const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
          angles.push(
            (Math.acos(Math.max(-1, Math.min(1, dot / (lengths[i] * lengths[j])))) * 180) / Math.PI,
          )
        }
      }
      expect(angles.length).toBe(15)
      const rounded = angles.map((a) => Number(a.toFixed(3))).sort((a, b) => a - b)
      expect(rounded).toEqual([
        85.685, 85.685, 85.685, 85.685, 85.685, 85.685,
        94.315, 94.315, 94.315, 94.315, 94.315, 94.315,
        180, 180, 180,
      ])
      // A regular octahedron would give twelve 90° angles; a tetrahedron four vertices.
      expect(rounded.filter((a) => Math.abs(a - 90) < 0.01).length).toBe(0)
      expect(rounded.filter((a) => Math.abs(a - 109.471) < 0.01).length).toBe(0)
      // Three trans pairs: the octahedron is centrosymmetric, distorted along [111].
      expect(rounded.filter((a) => Math.abs(a - 180) < 1e-6).length).toBe(3)
    }
  })

  it('shares corners only: no edge-sharing or face-sharing Fe polyhedra', () => {
    const one = sharingHistogram(corePolyhedra(supercell([1, 1, 1], true)))
    expect(one).toStrictEqual({ '1': 6 })
    const three = sharingHistogram(corePolyhedra(supercell([3, 3, 3], true)))
    expect(three).toStrictEqual({ '0': 5328, '1': 450 })
    for (const h of [one, three]) {
      expect(h['2']).toBeUndefined()
      expect(h['3']).toBeUndefined()
    }
  })

  it('displays zero polyhedra at 1x1x1 when completeSurface is off', () => {
    // Documented existing behaviour: the coordination shells of the single cell are
    // truncated, so no Fe reaches six anion ligands. Not a defect and not changed here.
    const sc = supercell([1, 1, 1], false)
    expect(sc.atoms.length).toBe(12)
    expect(sc.bonds.length).toBe(10)
    expect(findPolyhedra(sc.atoms, sc.bonds)).toEqual([])
  })

  it('still shows 62 truncated-core FeS6 at 3x3x3 when completeSurface is off', () => {
    const sc = supercell([3, 3, 3], false)
    expect(sc.atoms.length).toBe(324)
    expect(sc.bonds.length).toBe(558)
    expect(tally(corePolyhedra(sc))).toStrictEqual({ Fe6: 62 })
  })
})

describe('pyrite provenance carries the full experimental record', () => {
  const p = buildPyriteRecord().structure.provenance

  it('is classified experimental and attributed to the publication', () => {
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('mcdougall2022')
    expect(p.source).toMatch(/McDougall/)
    expect(p.source).toMatch(/2022/)
    expect(p.license).toMatch(/CC-BY/)
    expect(p.retrieved).toBe('2026-11-15')
    expect(referenceById('mcdougall2022')).toBeDefined()
  })

  it('names the Rietveld method, the program and the laboratory X-ray source', () => {
    const d = p.detail!
    expect(d).toMatch(/Rietveld/)
    expect(d).toContain('GSAS-II')
    expect(d).toMatch(/X-ray powder/i)
    expect(d).toContain('1.78892')
    expect(d).toContain('1.79278')
    expect(d).toContain('1.7891')
    expect(d).toMatch(/Kα/)
  })

  it('reports the refinement residuals and labels RF as a phase residual', () => {
    const d = p.detail!
    expect(d).toContain('1184')
    expect(d).toContain('0.09317')
    expect(d).toContain('0.07083')
    expect(d).toContain('0.04032')
    expect(d).toContain('2.319')
    expect(d).toContain('0.02912')
    expect(d).toMatch(/Rwp/)
    expect(d).toMatch(/Rp\b/)
    expect(d).toMatch(/Rexp/)
    expect(d).toMatch(/phase/i)
    // The pyrite RF must never be presented as the overall Rietveld residual.
    expect(d).toMatch(/not the overall/i)
  })

  it('names the starting model without presenting it as the refined source', () => {
    const d = p.detail!
    expect(d).toContain('04-014-3191')
    expect(d).toMatch(/Wu/)
    expect(d).toMatch(/starting model/i)
  })

  it('discloses that occupancies were fixed at 1.000 and not refined', () => {
    const d = p.detail!
    expect(d).toMatch(/fixed/i)
    expect(d).toContain('1.000')
    expect(d).toMatch(/not refined/i)
    expect(d).toMatch(/insensitive/i)
  })

  it('discloses the multiphase concentrate and never calls it pure natural pyrite', () => {
    const d = p.detail!
    expect(d).toContain('80.29(27)')
    expect(d).toContain('9.12')
    expect(d).toContain('5.80')
    expect(d).toContain('4.13')
    expect(d).toContain('0.65')
    expect(d).toMatch(/Thackaringa/)
    expect(d).toMatch(/Broken Hill/)
    expect(d).toMatch(/Pyrite Hill/)
    expect(d).toMatch(/February 2019/)
    expect(d).toMatch(/flotation concentrate/i)
    expect(d).toMatch(/five minutes|5 min/i)
    expect(d).toMatch(/tungsten.carbide/i)
    expect(d).toMatch(/end-member/i)
    expect(d).not.toMatch(/pure natural pyrite/i)
  })

  it('separates established from possible substitutions and notes the W contamination', () => {
    const d = p.detail!
    expect(d).toContain('0.987(8)')
    expect(d).toContain('0.012(10)')
    expect(d).toContain('0.002(4)')
    expect(d).toMatch(/Co-for-Fe/)
    expect(d).toMatch(/established/i)
    expect(d).toMatch(/Ni-for-Fe/)
    expect(d).toMatch(/As-for-S/)
    expect(d).toMatch(/possible, not established/i)
    expect(d).toContain('PbS')
    expect(d).toMatch(/\bY\b/)
    expect(d).toMatch(/\bW\b/)
    expect(d).toMatch(/contamination/i)
  })

  it('discloses that the derivative carries no header licence statement', () => {
    expect(p.detail).toMatch(/no header licence/i)
  })
})

describe('pyrite identity is distinct from the other six bundled minerals', () => {
  it('uses its own id, name, formula and accent', () => {
    const r = buildPyriteRecord()
    const others = [
      buildQuartzRecord(),
      buildHaliteRecord(),
      buildCalciteRecord(),
      buildBerylRecord(),
      buildRutileRecord(),
      buildGypsumRecord(),
    ]
    expect(r.id).toBe('pyrite')
    expect(r.name).toBe('Pyrite')
    expect(r.formula).toBe('FeS2')
    expect(r.accent).toBe(PYRITE_ACCENT)
    expect(r.bundled).toBe(true)
    expect(r.schemaVersion).toBe('1.0.0')
    const all = [r, ...others]
    expect(new Set(all.map((m) => m.id)).size).toBe(7)
    expect(new Set(all.map((m) => m.accent)).size).toBe(7)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(7)
  })

  it('does not inherit any other mineral’s curated block', () => {
    const r = buildPyriteRecord()
    expect(r.properties).toBe(PYRITE_PROPERTIES)
    expect(r.geology).toBe(PYRITE_GEOLOGY)
    expect(r.raman).toBeNull()
  })
})

describe('curated pyrite properties are the handbook values', () => {
  const p = PYRITE_PROPERTIES

  it('separates all four densities by meaning', () => {
    expect(p.density.value).toContain('5.018')
    expect(p.density.value).toContain('5.013')
    expect(p.density.value).toContain('measured')
    expect(p.density.value).toContain('calculated')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-pyrite')
    expect(p.density.note).toContain('5.0054')
    expect(p.density.note).toContain('5.00531')
    expect(p.density.note).toContain('5.4179')
    expect(p.density.note).toContain('5.419730')
    // The handbook's own D(calc.) is inconsistent with its own quoted cell.
    expect(p.density.note).toContain('5.41696')
  })

  it('quotes an app-computed density the app actually produces from the bundled cell', () => {
    const s = buildPyriteRecord().structure
    const rho = densityFromCell(s.z!, molarMass('FeS2'), s.volume)
    expect(rho.toFixed(5)).toBe('5.00531')
    expect(Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!).toBeLessThan(
      CONSISTENCY_TOLERANCES.density_rel_warn,
    )
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('6–6.5')
    expect(p.hardness.note).toContain('1505–1520')
    expect(p.hardness.note).toContain('100 g')
    expect(p.luster.value).toBe('Metallic; splendent')
    expect(p.streak.value).toBe('Greenish black to brownish black')
    expect(p.fracture.value).toBe('Conchoidal to uneven')
    expect(p.cleavage.value).toBe('{001}, indistinct; partings on {011} and {111}, indistinct')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Opaque')
  })

  it('reports reflected-light optics only, because pyrite is opaque', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Color')).toBe(
      'Pale brass-yellow, tarnishes darker and iridescent; in polished section creamy white',
    )
    expect(byLabel.get('Anisotropism')).toBe('Rarely')
    const labels = p.optical.map((o) => o.label.toLowerCase())
    for (const absent of ['refractive', 'birefringence', 'dispersion', '2v', 'pleochroism', 'absorption', 'optical character']) {
      expect(labels.some((l) => l.includes(absent))).toBe(false)
    }
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-pyrite')).toBe(true)
  })

  it('transcribes all 16 reported reflectance wavelengths without inventing a unit', () => {
    const r = p.optical.find((o) => o.label === 'Reflectance R')!
    expect(r.value).toContain('(400) 38.2')
    expect(r.value).toContain('(700) 57.0')
    expect(r.value.match(/\(\d+\)/g)).toHaveLength(16)
    expect(r.value.match(/\d+\.\d/g)).toHaveLength(16)
    expect(r.provenance.referenceId).toBe('hom-pyrite')
    expect(r.note).toMatch(/%/)
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-pyrite')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('does not infer piezoelectricity from the centrosymmetric point group', () => {
    expect(p.piezoelectric.value).not.toMatch(/^(Yes|No)$/i)
    expect(p.piezoelectric.provenance.detail).toMatch(/2\/m/)
  })

  it('carries no oxidation states, because the formal assignment is contested', () => {
    expect(p.oxidationStates).toEqual([])
    expect(JSON.stringify(p)).not.toContain('Fe2+')
    expect(JSON.stringify(p)).not.toContain('S2 2-')
  })

  it('does not import the Ni/Co-bearing specimen analyses as the record composition', () => {
    const text = JSON.stringify(p)
    for (const specimen of ['16.69', '13.90', '29.30', '33.32', '46.49']) {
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

describe('pyrite geology contains only what the handbook reports', () => {
  const g = PYRITE_GEOLOGY

  it('names marcasite as the only polymorph and keeps cattierite out of that list', () => {
    expect(g.polymorphs.map((x) => [x.name, x.formula])).toEqual([['Marcasite', 'FeS2']])
    for (const poly of g.polymorphs) expect(poly.stability).toMatch(/not reported/i)
    expect(JSON.stringify(g.polymorphs)).not.toMatch(/cattierite/i)
    // Cattierite is CoS2, a series member, so it belongs in the formation prose.
    expect(g.formation).toMatch(/cattierite/i)
    expect(g.formation).toMatch(/CoS2/)
    expect(g.formation).toMatch(/pyrite group/i)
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
    expect(text).toMatch(/hydrothermal veins/i)
    expect(text).toMatch(/magmatic segregation/i)
    expect(text).toMatch(/pegmatite/i)
    expect(text).toMatch(/contact metamorphic/i)
    expect(text).toMatch(/diagenetic replacement/i)
    expect(text).toMatch(/sedimentary/i)
    for (const assoc of ['pyrrhotite', 'marcasite', 'galena', 'sphalerite', 'arsenopyrite', 'chalcopyrite', 'hematite', 'fluorite', 'quartz', 'barite', 'calcite']) {
      expect(text.toLowerCase()).toContain(assoc)
    }
  })

  it('reports the handbook habit and twinning', () => {
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/pyritohedral/i)
    expect(text).toMatch(/25 cm/)
    expect(text).toMatch(/framboidal/i)
    expect(text).toMatch(/striated/i)
    expect(text).toMatch(/\[001\]/)
    expect(text).toMatch(/\{011\}/)
    expect(text).toMatch(/penetration/i)
  })

  it('names only handbook localities, with the recovered tilde', () => {
    expect(g.localities.length).toBe(14)
    const names = g.localities.map((l) => `${l.name} ${l.note}`).join(' ')
    for (const place of ['Rio Marina', 'Elba', 'Traversella', 'Ambasaguas', 'Navajun', 'Logroño', 'Aktchitao', 'Ibex mine', 'Leadville', 'Sparta', 'Santo Niño', 'Duquesne', 'French Creek', 'Carleton talc mine', 'Butte', 'Spruce claim', 'Buick mine', 'Bixby', 'Quiruvilca', 'Huanzala']) {
      expect(names).toContain(place)
    }
    expect(names).not.toMatch(/Herkimer|Wieliczka|Muzo|Thackaringa/)
    expect(names).not.toContain('~')
  })

  it('attributes the whole block to the handbook pyrite entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-pyrite')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })
})

describe('pyrite source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const r = buildPyriteRecord()
    for (const id of r.sources) expect(referenceById(id)).toBeDefined()
    expect(r.sources).toEqual(['mcdougall2022', 'hom-pyrite', 'warr2021'])
  })

  it('does not reuse another mineral’s specific entries', () => {
    const r = buildPyriteRecord()
    for (const id of ['hom', 'hom-halite', 'hom-calcite', 'hom-beryl', 'hom-rutile', 'mindat', 'levien1980', 'hemley1994', 'finger1978', 'sato1987', 'li2024', 'markgraf1985', 'hazen1986', 'meagher1979', 'henry2009']) {
      expect(r.sources).not.toContain(id)
    }
  })

  it('cites the IMA-CNMNC symbol Py for pyrite', () => {
    const warr = referenceById('warr2021')!
    expect(warr.usedFor).toMatch(/Pyrite/)
    expect(warr.usedFor).toMatch(/\bPy\b/)
  })

  it('records that the structure source supports no spectroscopy', () => {
    expect(referenceById('mcdougall2022')!.usedFor).toMatch(/Rietveld/)
    expect(referenceById('mcdougall2022')!.usedFor).toMatch(/spectroscopy/i)
    expect(referenceById('hom-pyrite')!.usedFor).toMatch(/varieties/i)
  })

  it('preserves the reported magnetism and conductivity without inventing a schema slot', () => {
    const hom = referenceById('hom-pyrite')!
    expect(hom.usedFor).toMatch(/Paramagnetic/)
    expect(hom.usedFor).toMatch(/semiconductor/)
    expect(JSON.stringify(PYRITE_PROPERTIES)).not.toMatch(/paramagnetic/i)
  })

  it('discloses that the handbook omits the space-group overbar', () => {
    expect(referenceById('hom-pyrite')!.usedFor).toMatch(/overbar/i)
  })
})

describe('the planned-mineral list no longer offers pyrite', () => {
  it('keeps exactly Fluorite and Corundum in that order', () => {
    expect(PLANNED_MINERALS.map((p) => p.name)).toEqual(['Fluorite', 'Corundum'])
    expect(PLANNED_MINERALS.map((p) => p.formula)).toEqual(['CaF2', 'Al2O3'])
  })

  it('leaves no planned species that is already bundled', () => {
    const bundled = [
      buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(),
      buildBerylRecord(), buildRutileRecord(), buildGypsumRecord(), buildPyriteRecord(),
    ]
    const names = new Set(bundled.map((m) => m.name))
    const formulas = new Set(bundled.map((m) => m.formula))
    for (const p of PLANNED_MINERALS) {
      expect(names.has(p.name)).toBe(false)
      expect(formulas.has(p.formula)).toBe(false)
    }
  })
})