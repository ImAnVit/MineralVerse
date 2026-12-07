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
  BUNDLED_BERYL_CIF,
} from './library'
import { BERYL_ACCENT, BERYL_GEOLOGY, BERYL_PROPERTIES } from './beryl'
import { PLANNED_MINERALS } from './quartz'

const FIXTURE = join(__dirname, '../lib/__fixtures__/cif/beryl-9001018.cif')
// Independently computed from the downloaded COD bytes with sha256sum, not from the app.
const BERYL_SHA = 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy beryl entry.'

describe('the bundled beryl CIF', () => {
  it('is byte-identical to COD fixture 9001018', () => {
    expect(BUNDLED_BERYL_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_BERYL_CIF)).toBe(BERYL_SHA)
    expect(buildBerylRecord().structure.provenance.sha256).toBe(BERYL_SHA)
  })

  it('is a different determination from the Bragg 1926 regression fixture', () => {
    const bragg = readFileSync(join(__dirname, '../lib/__fixtures__/cif/beryl-1010541.cif'), 'utf8')
    expect(BUNDLED_BERYL_CIF).not.toBe(bragg)
    expect(BUNDLED_BERYL_CIF).toContain('data_9001018')
    expect(bragg).toContain('data_1010541')
  })
})

describe('the beryl structure is the Hazen, Au & Finger ambient-pressure determination', () => {
  const s = buildBerylRecord().structure

  it('reports the CIF cell, not the handbook cell range', () => {
    expect(s.lattice).toEqual({ a: 9.208, b: 9.208, c: 9.188, alpha: 90, beta: 90, gamma: 120 })
    expect(s.volume).toBe(674.656)
    // The handbook reports ranges a = 9.205–9.274, c = 9.187–9.249 across compositions.
    expect(s.lattice.a).not.toBe(9.205)
    expect(s.lattice.c).not.toBe(9.249)
  })

  it('reports P 6/m c c (#192), hexagonal, Z = 2, 24 symmetry operations', () => {
    expect(s.spaceGroupName).toBe('P 6/m c c')
    expect(s.spaceGroupNumber).toBe(192)
    expect(s.crystalSystem).toBe('hexagonal')
    expect(s.z).toBe(2)
    expect(s.symmetryOperations.length).toBe(24)
  })

  it('keeps the five asymmetric sites with their reported coordinates', () => {
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.multiplicity])).toEqual([
      ['Be', 'Be', [0.5, 0, 0.25], 6],
      ['Al', 'Al', [0.33333, 0.66667, 0.25], 4],
      ['Si', 'Si', [0.3876, 0.1159, 0], 12],
      ['O1', 'O', [0.3103, 0.2369, 0], 12],
      ['O2', 'O', [0.4985, 0.1456, 0.1453], 24],
    ])
  })

  it('defaults every occupancy to 1 and invents no Wyckoff letters', () => {
    // The CIF has no _atom_site_occupancy column and no Wyckoff symbols.
    expect(s.sites.every((site) => site.occupancy === 1)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
  })

  it('leaves uij null because the parser does not read isotropic ADPs', () => {
    // D2: cif.ts is deliberately unchanged. The reported Uiso values survive only in rawCif.
    expect(s.sites.every((site) => site.uij === null)).toBe(true)
    expect(s.rawCif).toContain('_atom_site_U_iso_or_equiv')
    for (const u of ['0.00722', '0.00646', '0.00557', '0.01039', '0.00861']) {
      expect(s.rawCif).toContain(u)
    }
  })

  it('expands to 58 atoms: Be6 Al4 Si12 O36 = 2 x Be3Al2Si6O18', () => {
    const counts: Record<string, number> = {}
    for (const atom of s.atoms) counts[atom.element] = (counts[atom.element] ?? 0) + 1
    expect(s.atoms.length).toBe(58)
    expect(counts).toEqual({ Be: 6, Al: 4, Si: 12, O: 36 })
  })

  it('keeps the diffraction density and reports pressure without inventing temperature', () => {
    expect(s.densityDiffraction).toBe(2.646)
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBe('P = 100 kPa')
    expect(s.conditions).not.toMatch(/T =/)
  })

  it('preserves rawCif and passes validation without errors or warnings', () => {
    expect(s.rawCif).toBe(BUNDLED_BERYL_CIF)
    expect(s.validation.errors).toEqual([])
    expect(s.validation.warnings).toEqual([])
  })

  it('attributes the determination to COD 9001018 / AMCSD 0001040', () => {
    const p = s.provenance
    expect(p.kind).toBe('experimental')
    expect(p.source).toBe('COD 9001018 · AMCSD 0001040')
    expect(p.referenceId).toBe('hazen1986')
    expect(p.sourceId).toBe('9001018')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/9001018.html')
    expect(p.fileName).toBe('beryl.cif')
    expect(p.detail).toMatch(/Hazen/)
    // Verbatim from the CIF publication title, which writes ".001 kbar".
    expect(p.detail).toMatch(/Pressure = \.001 kbar/)
    expect(p.license).toContain('proper attribution')
    expect(p.retrieved).toBe('2024-04-18')
  })

  it('discloses that Z = 2 was inserted by COD, not reported by AMCSD', () => {
    const detail = buildBerylRecord().structure.provenance.detail
    expect(detail).toMatch(/COD/)
    expect(detail).toMatch(/Z = 2/)
    expect(detail).toMatch(/291269/)
  })

  it('discloses the unparsed isotropic ADPs rather than silently dropping them', () => {
    const detail = buildBerylRecord().structure.provenance.detail
    expect(detail).toMatch(/U_iso_or_equiv/)
    expect(detail).toMatch(/rawCif/)
  })

  it('does not claim a natural sample origin, which could not be verified', () => {
    const detail = buildBerylRecord().structure.provenance.detail
    expect(detail).not.toMatch(/natural/i)
    expect(detail).toMatch(/origin/i)
  })
})

describe('beryl identity is distinct from quartz, halite and calcite', () => {
  it('uses its own id, name, formula and accent', () => {
    const b = buildBerylRecord()
    const others = [buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord()]
    expect(b.id).toBe('beryl')
    expect(b.name).toBe('Beryl')
    expect(b.formula).toBe('Be3Al2Si6O18')
    expect(b.accent).toBe(BERYL_ACCENT)
    expect(b.bundled).toBe(true)
    expect(b.schemaVersion).toBe('1.0.0')
    const all = [b, ...others]
    expect(new Set(all.map((m) => m.id)).size).toBe(4)
    expect(new Set(all.map((m) => m.accent)).size).toBe(4)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(4)
  })

  it('does not inherit any other mineral’s curated block', () => {
    const b = buildBerylRecord()
    expect(b.properties).toBe(BERYL_PROPERTIES)
    expect(b.geology).toBe(BERYL_GEOLOGY)
    expect(b.raman).toBeNull()
  })
})

describe('curated beryl properties are the handbook values', () => {
  const p = BERYL_PROPERTIES

  it('separates the handbook densities from the diffraction density', () => {
    expect(p.density.value).toContain('2.63–2.97')
    expect(p.density.value).toContain('2.7 average')
    expect(p.density.value).toContain('2.640')
    expect(p.density.value).toContain('measured')
    expect(p.density.value).toContain('calculated')
    expect(p.density.value).toContain('alkali')
    expect(p.density.value).not.toContain('2.646')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-beryl')
    expect(p.density.note).toContain('2.646')
    expect(p.density.note).toContain('2.6459')
    expect(p.density.note).toContain('2.640')
  })

  it('quotes an app-computed density the app actually produces from the bundled cell', () => {
    const s = buildBerylRecord().structure
    const rho = densityFromCell(s.z!, molarMass('Be3Al2Si6O18'), s.volume)
    expect(rho.toFixed(4)).toBe('2.6459')
    // Inside both validator tolerances, which is why the CIF raises no warning.
    expect(Math.abs(rho - s.densityDiffraction!) / s.densityDiffraction!).toBeLessThan(0.02)
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('7.5–8')
    expect(p.hardness.note).toContain('1190–1450')
    expect(p.luster.value).toBe('Vitreous; resinous')
    expect(p.streak.value).toBe('White')
    expect(p.fracture.value).toBe('Conchoidal to uneven')
    expect(p.cleavage.value).toBe('{0001}, imperfect')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Transparent to translucent')
  })

  it('reports the handbook optical properties, including the uniaxial negative sign', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical character')).toBe('Uniaxial (−)')
    expect(byLabel.get('Refractive index nω')).toBe('1.567–1.610')
    expect(byLabel.get('Refractive index nε')).toBe('1.565–1.599')
    expect(byLabel.get('Pleochroism')).toBe(
      'Weak to distinct; O = colorless, yellowish green, light blue, yellowish red; E = sea-green, blue, purplish red',
    )
    expect(byLabel.get('Color')).toContain('raspberry-red')
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-beryl')).toBe(true)
    // ω > ε is consistent with the negative sign; the glyphs were recovered from the
    // embedded cmmi10 post table (omega, epsilon1), not inferred from the sign.
    expect(p.optical.find((o) => o.label === 'Refractive index nω')!.note).toMatch(/alkali/)
  })

  it('omits birefringence, dispersion, 2V and absorption, which the entry does not report', () => {
    const labels = p.optical.map((o) => o.label.toLowerCase())
    expect(labels.some((l) => /birefringence|dispersion|2v|absorption/.test(l))).toBe(false)
    expect(JSON.stringify(p)).not.toContain('0.002')
    expect(JSON.stringify(p)).not.toContain('0.011')
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-beryl')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('does not infer piezoelectricity from the centrosymmetric point group', () => {
    expect(p.piezoelectric.value).not.toMatch(/^(Yes|No)$/i)
    expect(p.piezoelectric.provenance.detail).toMatch(/6\/m/)
  })

  it('carries no oxidation states, because none were curated for this record', () => {
    expect(p.oxidationStates).toEqual([])
    // The Bragg 1926 fixture has an oxidation loop; it belongs to a different determination.
    expect(JSON.stringify(p)).not.toContain('Be2+')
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

describe('beryl geology contains only what the handbook reports', () => {
  const g = BERYL_GEOLOGY

  it('leaves varieties empty because the entry has no varieties section', () => {
    expect(g.varieties).toEqual([])
    const text = JSON.stringify(g)
    for (const variety of ['emerald', 'aquamarine', 'heliodor', 'morganite', 'goshenite', 'vorobyevite', 'bixbite']) {
      expect(text.toLowerCase()).not.toContain(variety)
    }
    expect(g.provenance.detail).toMatch(/varieties/i)
    expect(g.provenance.detail).toMatch(/IMA/)
  })

  it('leaves polymorphs and uses empty rather than inventing them', () => {
    expect(g.polymorphs).toEqual([])
    expect(g.uses).toEqual([])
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
    expect(text).toMatch(/nepheline syenite/i)
    expect(text).toMatch(/mafic metamorphic/i)
    expect(text).toMatch(/hydrothermal veins/i)
    expect(text).toMatch(/rhyolite/i)
    for (const assoc of ['quartz', 'feldspar', 'muscovite', 'lepidolite', 'spodumene', 'amblygonite', 'tourmaline', 'topaz', 'cassiterite', 'columbite', 'tantalite']) {
      expect(text.toLowerCase()).toContain(assoc)
    }
    expect(text).toMatch(/18 m/)
    expect(text).toMatch(/trapiche/i)
  })

  it('names only handbook localities, with the recovered diacritics', () => {
    expect(g.localities.length).toBeGreaterThan(0)
    const names = g.localities.map((l) => `${l.name} ${l.note ?? ''}`).join(' ')
    for (const place of ['Mursinka', 'Volhynia', 'Muiâne', 'Alto Ligonha', 'Antsirabe', 'Rafin-Gabas', 'Sandawana', 'Muzo', 'Chivor', 'Boyacá', 'Teófilo Otoni', 'Mingora', 'Khenj', 'Hiddenite', 'Wah Wah', 'Chaffee', 'Sawtooth']) {
      expect(names).toContain(place)
    }
    expect(names).not.toMatch(/Herkimer|Wieliczka|Hallstadt/)
  })

  it('attributes the whole block to the handbook beryl entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-beryl')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })
})

describe('beryl source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const b = buildBerylRecord()
    for (const id of b.sources) expect(referenceById(id)).toBeDefined()
    expect(b.sources).toEqual(['hazen1986', 'hom-beryl', 'warr2021'])
  })

  it('does not reuse another mineral’s specific entries', () => {
    const b = buildBerylRecord()
    for (const id of ['hom', 'hom-halite', 'hom-calcite', 'mindat', 'levien1980', 'hemley1994', 'finger1978', 'sato1987', 'li2024', 'markgraf1985']) {
      expect(b.sources).not.toContain(id)
    }
  })

  it('cites the IMA-CNMNC symbol Brl for beryl', () => {
    const warr = referenceById('warr2021')!
    expect(warr.usedFor).toMatch(/Beryl/)
    expect(warr.usedFor).toMatch(/\bBrl\b/)
  })

  it('records that the structure source supports no spectroscopy', () => {
    expect(referenceById('hazen1986')!.usedFor).toMatch(/COD 9001018/)
    expect(referenceById('hom-beryl')!.usedFor).toMatch(/varieties/i)
  })
})

describe('the planned-mineral list is untouched by adding beryl', () => {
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