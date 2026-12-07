import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { densityFromCell } from '../lib/crystal'
import { molarMass } from '../lib/chemistry'
import { referenceById } from './references'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  BUNDLED_RUTILE_CIF,
} from './library'
import { RUTILE_ACCENT, RUTILE_GEOLOGY, RUTILE_PROPERTIES } from './rutile'
import { PLANNED_MINERALS } from './quartz'

const FIXTURE = join(__dirname, '../lib/__fixtures__/cif/rutile-9004141.cif')
// Independently computed from the downloaded COD bytes with sha256sum, not from the app.
const RUTILE_SHA = 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy rutile entry.'

describe('the bundled rutile CIF', () => {
  it('is byte-identical to COD fixture 9004141', () => {
    expect(BUNDLED_RUTILE_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_RUTILE_CIF)).toBe(RUTILE_SHA)
    expect(buildRutileRecord().structure.provenance.sha256).toBe(RUTILE_SHA)
  })

  it('is the real asymmetric-unit entry, not the synthetic full-cell expansion', () => {
    const fullcell = readFileSync(join(__dirname, '../lib/__fixtures__/cif/rutile-fullcell.cif'), 'utf8')
    expect(BUNDLED_RUTILE_CIF).not.toBe(fullcell)
    expect(BUNDLED_RUTILE_CIF).toContain('data_9004141')
    expect(BUNDLED_RUTILE_CIF).toContain('_database_code_amcsd')
    // Two asymmetric sites, not the six pre-expanded sites of the synthetic derivative.
    expect(BUNDLED_RUTILE_CIF).toContain('_atom_site_fract_x')
    expect(buildRutileRecord().structure.sites.length).toBe(2)
  })
})

describe('the rutile structure is the Meagher & Lager 25 °C determination', () => {
  const s = buildRutileRecord().structure

  it('reports the CIF cell, not the handbook "synthetic" cell', () => {
    expect(s.lattice).toEqual({ a: 4.593, b: 4.593, c: 2.959, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(62.422)
    // The handbook lists a = 4.5937, c = 2.9587 for a synthetic sample.
    expect(s.lattice.a).not.toBe(4.5937)
    expect(s.lattice.c).not.toBe(2.9587)
  })

  it('reports P 42/m n m (#136), tetragonal, Z = 2, 16 symmetry operations', () => {
    expect(s.spaceGroupName).toBe('P 42/m n m')
    expect(s.spaceGroupNumber).toBe(136)
    expect(s.crystalSystem).toBe('tetragonal')
    expect(s.z).toBe(2)
    expect(s.symmetryOperations.length).toBe(16)
  })

  it('keeps the two reported asymmetric sites verbatim', () => {
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.multiplicity])).toEqual([
      ['Ti', 'Ti', [0, 0, 0], 2],
      ['O', 'O', [0.3051, 0.3051, 0], 4],
    ])
  })

  it('defaults every occupancy to 1 because the CIF omits the column', () => {
    expect(BUNDLED_RUTILE_CIF).not.toContain('_atom_site_occupancy')
    expect(s.sites.every((site) => site.occupancy === 1)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
  })

  it('round-trips the anisotropic displacement parameters of both sites', () => {
    expect(s.sites.map((site) => site.uij)).toEqual([
      [0.00695, 0.00695, 0.00204, -0.00011, 0, 0],
      [0.00823, 0.00823, 0.00435, -0.0015, 0, 0],
    ])
  })

  it('expands to 6 atoms: Ti2 O4 = 2 x TiO2', () => {
    const counts: Record<string, number> = {}
    for (const atom of s.atoms) counts[atom.element] = (counts[atom.element] ?? 0) + 1
    expect(s.atoms.length).toBe(6)
    expect(counts).toEqual({ Ti: 2, O: 4 })
  })

  it('keeps the diffraction density and invents neither temperature nor pressure', () => {
    expect(s.densityDiffraction).toBe(4.25)
    expect(s.densityMeasured).toBeNull()
    // No _diffrn_ambient_* tags: 25 °C lives in the publication title only.
    expect(BUNDLED_RUTILE_CIF).not.toContain('_diffrn_ambient_temperature')
    expect(BUNDLED_RUTILE_CIF).not.toContain('_diffrn_ambient_pressure')
    expect(s.conditions).toBeNull()
  })

  it('preserves rawCif and passes validation without errors or warnings', () => {
    expect(s.rawCif).toBe(BUNDLED_RUTILE_CIF)
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
  })

  it('attributes the determination to COD 9004141 / AMCSD 0005164', () => {
    const p = s.provenance
    expect(p.kind).toBe('experimental')
    expect(p.source).toBe('COD 9004141 · AMCSD 0005164')
    expect(p.referenceId).toBe('meagher1979')
    expect(p.sourceId).toBe('9004141')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/9004141.html')
    expect(p.fileName).toBe('rutile.cif')
    expect(p.detail).toMatch(/Meagher/)
    expect(p.detail).toMatch(/Lager/)
    expect(p.detail).toMatch(/25 degrees C/)
    expect(p.detail).toMatch(/291351/)
    expect(p.license).toContain('proper attribution')
    expect(p.retrieved).toBe('2024-04-25')
  })

  it('discloses that occupancy 1 is a parser default, not a reported measurement', () => {
    const detail = buildRutileRecord().structure.provenance.detail
    expect(detail).toMatch(/_atom_site_occupancy/)
    expect(detail).toMatch(/occupancy 1/)
  })

  it('discloses that the temperature comes from the title and the pressure is undocumented', () => {
    const detail = buildRutileRecord().structure.provenance.detail
    expect(detail).toMatch(/conditions/)
    expect(detail).toMatch(/null/)
    expect(detail).toMatch(/pressure/i)
  })

  it('does not claim a natural or synthetic sample origin, which the CIF does not report', () => {
    expect(BUNDLED_RUTILE_CIF).not.toContain('_chemical_compound_source')
    const detail = buildRutileRecord().structure.provenance.detail
    expect(detail).toMatch(/origin/i)
  })
})

describe('rutile identity is distinct from the other four bundled minerals', () => {
  it('uses its own id, name, formula and accent', () => {
    const r = buildRutileRecord()
    const others = [buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(), buildBerylRecord()]
    expect(r.id).toBe('rutile')
    expect(r.name).toBe('Rutile')
    expect(r.formula).toBe('TiO2')
    expect(r.accent).toBe(RUTILE_ACCENT)
    expect(r.bundled).toBe(true)
    expect(r.schemaVersion).toBe('1.0.0')
    const all = [r, ...others]
    expect(new Set(all.map((m) => m.id)).size).toBe(5)
    expect(new Set(all.map((m) => m.accent)).size).toBe(5)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(5)
  })

  it('does not inherit any other mineral’s curated block', () => {
    const r = buildRutileRecord()
    expect(r.properties).toBe(RUTILE_PROPERTIES)
    expect(r.geology).toBe(RUTILE_GEOLOGY)
    expect(r.raman).toBeNull()
  })
})

describe('curated rutile properties are the handbook values', () => {
  const p = RUTILE_PROPERTIES

  it('separates all four densities by meaning', () => {
    expect(p.density.value).toContain('4.23(2)')
    expect(p.density.value).toContain('4.25')
    expect(p.density.value).toContain('measured')
    expect(p.density.value).toContain('calculated')
    expect(p.density.value).toContain('Nb–Ta')
    expect(p.density.value).not.toContain('4.250')
    expect(p.density.value).not.toContain('4.24911')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-rutile')
    expect(p.density.note).toContain('4.250')
    expect(p.density.note).toContain('4.24911')
    expect(p.density.note).toContain('4.5937')
    expect(p.density.note).toContain('synthetic')
  })

  it('quotes an app-computed density the app actually produces from the bundled cell', () => {
    const s = buildRutileRecord().structure
    const rho = densityFromCell(s.z!, molarMass('TiO2'), s.volume)
    expect(rho.toFixed(5)).toBe('4.24911')
    // Inside both validator tolerances, which is why the CIF raises no warning.
    expect(Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!).toBeLessThan(0.02)
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('6–6.5')
    expect(p.hardness.note).toContain('894–974')
    expect(p.hardness.note).toContain('100 g')
    expect(p.luster.value).toBe('Adamantine to submetallic')
    expect(p.streak.value).toBe('Pale brown, yellowish brown; gray, greenish black with high Nb–Ta')
    expect(p.fracture.value).toBe('Conchoidal, subconchoidal, uneven')
    expect(p.cleavage.value).toBe('{110}, good; {100}, moderate; {111}, in traces')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Opaque, transparent in thin fragments')
  })

  it('reports the handbook optical properties, including the uniaxial positive sign', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical character')).toBe('Uniaxial (+)')
    expect(byLabel.get('Refractive index nω')).toBe('2.605–2.613')
    expect(byLabel.get('Refractive index nε')).toBe('2.899–2.901')
    expect(byLabel.get('Pleochroism')).toBe('Distinct; red, brown, yellow, green')
    expect(byLabel.get('Dispersion')).toBe('Strong')
    expect(byLabel.get('Absorption')).toBe('E > O')
    expect(byLabel.get('Anisotropism')).toBe('Strong')
    expect(byLabel.get('Color')).toContain('rarely grass-green')
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-rutile')).toBe(true)
    // ε > ω is consistent with the positive sign; both glyphs were recovered from
    // the embedded cmmi10 encoding (33 omega, 15 epsilon1), not inferred from it.
    expect(Number(byLabel.get('Refractive index nε')!.split('–')[0])).toBeGreaterThan(
      Number(byLabel.get('Refractive index nω')!.split('–')[1]),
    )
  })

  it('transcribes the reported reflectance table without inventing a unit', () => {
    const r = p.optical.find((o) => o.label === 'Reflectance R1–R2')!
    expect(r.value).toContain('(400) 23.7–27.0')
    expect(r.value).toContain('(700) 18.9–22.5')
    expect(r.value.match(/\(\d+\)/g)).toHaveLength(16)
    expect(r.value.match(/\d+\.\d–\d+\.\d/g)).toHaveLength(16)
    expect(r.provenance.referenceId).toBe('hom-rutile')
  })

  it('keeps the reported photosensitivity without adding a schema field', () => {
    const photo = p.optical.find((o) => o.label === 'Photosensitivity')!
    expect(photo.value).toBe('Photosensitive')
    expect(photo.provenance.kind).toBe('literature')
    expect(photo.provenance.referenceId).toBe('hom-rutile')
  })

  it('omits birefringence and 2V, which the entry does not report', () => {
    const labels = p.optical.map((o) => o.label.toLowerCase())
    expect(labels.some((l) => /birefringence|2v/.test(l))).toBe(false)
    expect(JSON.stringify(p)).not.toContain('0.294')
    expect(JSON.stringify(p)).not.toContain('0.288')
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-rutile')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('does not infer piezoelectricity from the centrosymmetric point group', () => {
    expect(p.piezoelectric.value).not.toMatch(/^(Yes|No)$/i)
    expect(p.piezoelectric.provenance.detail).toMatch(/4\/m/)
  })

  it('carries no oxidation states, because none were curated for this record', () => {
    expect(p.oxidationStates).toEqual([])
    expect(JSON.stringify(p)).not.toContain('Ti4+')
    expect(JSON.stringify(p)).not.toContain('O2-')
  })

  it('does not import the Fe-bearing handbook analysis as the record composition', () => {
    expect(JSON.stringify(p)).not.toContain('97.46')
    expect(JSON.stringify(p)).not.toContain('Fe2O3')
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

describe('rutile geology contains only what the handbook reports', () => {
  const g = RUTILE_GEOLOGY

  it('names the two TiO2 trimorphs without inventing stability fields', () => {
    expect(g.polymorphs.map((x) => [x.name, x.formula])).toEqual([
      ['Anatase', 'TiO2'],
      ['Brookite', 'TiO2'],
    ])
    for (const poly of g.polymorphs) {
      expect(poly.stability).toMatch(/not reported/i)
    }
  })

  it('leaves varieties and uses empty because the entry has no such sections', () => {
    expect(g.varieties).toEqual([])
    expect(g.uses).toEqual([])
    const text = JSON.stringify(g)
    for (const variety of ['sagenite', 'ilmenorutile', 'struverite']) {
      expect(text.toLowerCase()).not.toContain(variety)
    }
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
    expect(text).toMatch(/granite pegmatite/i)
    expect(text).toMatch(/anorthosite/i)
    expect(text).toMatch(/hydrothermally-altered/i)
    expect(text).toMatch(/gneiss/i)
    expect(text).toMatch(/schist/i)
    expect(text).toMatch(/contact metamorphosed limestone/i)
    expect(text).toMatch(/detrital/i)
    for (const assoc of ['anatase', 'brookite', 'hematite', 'ilmenite', 'apatite', 'adularia', 'albite', 'titanite', 'chlorite', 'pyrophyllite', 'calcite', 'quartz']) {
      expect(text.toLowerCase()).toContain(assoc)
    }
    expect(text).toMatch(/25 cm/)
    expect(text).toMatch(/geniculated/i)
    expect(text).toMatch(/striated \[001\]/)
  })

  it('names only handbook localities, with the recovered ligature and dieresis', () => {
    expect(g.localities.length).toBeGreaterThan(0)
    const names = g.localities.map((l) => `${l.name} ${l.note}`).join(' ')
    for (const place of ['Cavradi', 'Tavetsch', 'Graubünden', 'Lodrino', 'Tessin', 'Pfitschtal', 'Trentino-Alto Adige', 'Saualpe', 'Herzogberg', 'Modriach', 'Kassoi Brod', 'Magnet Cove', 'Graves Mountain', 'Stony Point', 'Parkesburg', 'Champion mine', 'Conquista', 'Ibitiara', 'Giftkuppe', 'Omaruru']) {
      expect(names).toContain(place)
    }
    expect(names).not.toMatch(/Herkimer|Wieliczka|Muzo/)
    expect(names).not.toContain('ﬁ')
    expect(names).not.toContain('¨')
  })

  it('records the Fe-bearing analysis as a locality note, not as the record composition', () => {
    const graves = g.localities.find((l) => l.name.includes('Graves Mountain'))!
    expect(graves.note).toContain('97.46')
    expect(graves.note).toContain('2.62')
    expect(graves.note).toMatch(/Fe-bearing/i)
  })

  it('attributes the whole block to the handbook rutile entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-rutile')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })
})

describe('rutile source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const r = buildRutileRecord()
    for (const id of r.sources) expect(referenceById(id)).toBeDefined()
    expect(r.sources).toEqual(['meagher1979', 'hom-rutile', 'warr2021'])
  })

  it('does not reuse another mineral’s specific entries', () => {
    const r = buildRutileRecord()
    for (const id of ['hom', 'hom-halite', 'hom-calcite', 'hom-beryl', 'mindat', 'levien1980', 'hemley1994', 'finger1978', 'sato1987', 'li2024', 'markgraf1985', 'hazen1986']) {
      expect(r.sources).not.toContain(id)
    }
  })

  it('cites the IMA-CNMNC symbol Rt for rutile', () => {
    const warr = referenceById('warr2021')!
    expect(warr.usedFor).toMatch(/Rutile/)
    expect(warr.usedFor).toMatch(/\bRt\b/)
  })

  it('records that the structure source supports no spectroscopy', () => {
    expect(referenceById('meagher1979')!.usedFor).toMatch(/COD 9004141/)
    expect(referenceById('meagher1979')!.usedFor).toMatch(/spectroscopy/i)
    expect(referenceById('hom-rutile')!.usedFor).toMatch(/varieties/i)
  })
})

describe('the planned-mineral list no longer offers rutile', () => {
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