import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { referenceById } from './references'
import { buildHaliteRecord, buildQuartzRecord, BUNDLED_HALITE_CIF } from './library'
import { HALITE_ACCENT, HALITE_GEOLOGY, HALITE_PROPERTIES } from './halite'

const FIXTURE = join(__dirname, '../lib/__fixtures__/cif/halite-9000629.cif')
// Independently computed from the COD fixture with sha256sum, not from the app.
const HALITE_SHA = '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61'
const NOT_REPORTED = 'Not reported in the Handbook of Mineralogy halite entry.'

describe('the bundled halite CIF', () => {
  it('is byte-identical to COD fixture 9000629', () => {
    expect(BUNDLED_HALITE_CIF).toBe(readFileSync(FIXTURE, 'utf8'))
  })

  it('carries the checksum of those exact bytes', async () => {
    expect(await sha256Hex(BUNDLED_HALITE_CIF)).toBe(HALITE_SHA)
    expect(buildHaliteRecord().structure.provenance.sha256).toBe(HALITE_SHA)
  })
})

describe('the halite structure is the Finger & King 32 kbar determination', () => {
  const s = buildHaliteRecord().structure

  it('reports the compressed cell, not the ambient handbook cell', () => {
    expect(s.lattice).toEqual({ a: 5.4533, b: 5.4533, c: 5.4533, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(162.173)
    expect(s.lattice.a).not.toBe(5.6404)
  })

  it('reports Fm-3m (#225), cubic, Z = 4', () => {
    expect(s.spaceGroupName).toBe('F m -3 m')
    expect(s.spaceGroupNumber).toBe(225)
    expect(s.crystalSystem).toBe('cubic')
    expect(s.z).toBe(4)
  })

  it('places Na at the origin and Cl at the body centre of the F-centred cell', () => {
    expect(s.sites.map((site) => [site.label, site.element, site.fract])).toEqual([
      ['Na', 'Na', [0, 0, 0]],
      ['Cl', 'Cl', [0.5, 0.5, 0.5]],
    ])
    const counts: Record<string, number> = {}
    for (const atom of s.atoms) counts[atom.element] = (counts[atom.element] ?? 0) + 1
    expect(counts).toEqual({ Na: 4, Cl: 4 })
  })

  it('keeps the diffraction density and leaves measured density and conditions absent', () => {
    expect(s.densityDiffraction).toBe(2.394)
    expect(s.densityMeasured).toBeNull()
    // The CIF carries no _diffrn_ambient_* tags. The 32 kbar pressure is recorded
    // in provenance, never written into a field the file does not report.
    expect(s.conditions).toBeNull()
  })

  it('preserves rawCif and passes validation without errors', () => {
    expect(s.rawCif).toBe(BUNDLED_HALITE_CIF)
    expect(s.validation.errors).toEqual([])
  })

  it('attributes the determination to COD 9000629 / AMCSD 0000641 at 32 kbar', () => {
    const p = s.provenance
    expect(p.kind).toBe('experimental')
    expect(p.source).toBe('COD 9000629 · AMCSD 0000641')
    expect(p.referenceId).toBe('finger1978')
    expect(p.sourceId).toBe('9000629')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/9000629.html')
    expect(p.fileName).toBe('halite.cif')
    expect(p.detail).toMatch(/32 kbar/)
    expect(p.detail).toMatch(/Finger/)
    expect(p.license).toContain('proper attribution')
    expect(p.retrieved).toBe('2024-04-18')
  })
})

describe('halite identity is distinct from quartz', () => {
  it('uses its own id, name, formula and accent', () => {
    const h = buildHaliteRecord()
    const q = buildQuartzRecord()
    expect(h.id).toBe('halite')
    expect(h.name).toBe('Halite')
    expect(h.formula).toBe('NaCl')
    expect(h.accent).toBe(HALITE_ACCENT)
    expect(h.bundled).toBe(true)
    expect(h.schemaVersion).toBe('1.0.0')
    expect(h.id).not.toBe(q.id)
    expect(h.accent).not.toBe(q.accent)
    expect(h.structure.provenance.sourceId).not.toBe(q.structure.provenance.sourceId)
  })

  it('does not inherit any quartz curated block', () => {
    const h = buildHaliteRecord()
    expect(h.properties).toBe(HALITE_PROPERTIES)
    expect(h.geology).toBe(HALITE_GEOLOGY)
    expect(h.raman).toBeNull()
  })
})

describe('curated halite properties are the ambient handbook values', () => {
  const p = HALITE_PROPERTIES

  it('separates the ambient handbook density from the 32 kbar diffraction density', () => {
    expect(p.density.value).toContain('2.168')
    expect(p.density.value).toContain('2.165')
    expect(p.density.value).not.toContain('2.394')
    expect(p.density.provenance.kind).toBe('literature')
    expect(p.density.provenance.referenceId).toBe('hom-halite')
    expect(p.density.note).toMatch(/32 kbar/)
    expect(p.density.note).toContain('2.394')
  })

  it('reports the handbook physical properties verbatim', () => {
    expect(p.hardness.value).toBe('2–2.5')
    expect(p.luster.value).toBe('Vitreous')
    expect(p.streak.value).toBe('White')
    expect(p.fracture.value).toBe('Conchoidal')
    expect(p.cleavage.value).toBe('{001}, perfect')
    expect(p.tenacity.value).toBe('Brittle')
    expect(p.diaphaneity.value).toBe('Transparent')
  })

  it('reports the handbook optical properties, including isotropy and n = 1.5443', () => {
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Refractive index n')).toBe('1.5443')
    expect(byLabel.get('Optical character')).toMatch(/^Isotropic/)
    expect(byLabel.get('Optical character')).toMatch(/stress/)
    expect(byLabel.get('Dispersion')).toBe('Moderately strong')
    expect(p.optical.every((o) => o.provenance.referenceId === 'hom-halite')).toBe(true)
  })

  it('leaves every property the handbook does not report unknown, never inferred', () => {
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.value).toBe(NOT_REPORTED)
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.provenance.referenceId).toBe('hom-halite')
    }
    expect(p.bonding.text).toBe(NOT_REPORTED)
    expect(p.bonding.provenance.kind).toBe('unknown')
  })

  it('carries no oxidation states, because none were curated for this record', () => {
    expect(p.oxidationStates).toEqual([])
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

describe('halite geology contains only what the handbook reports', () => {
  const g = HALITE_GEOLOGY

  it('leaves polymorphs, varieties and uses empty rather than inventing them', () => {
    expect(g.polymorphs).toEqual([])
    expect(g.varieties).toEqual([])
    expect(g.uses).toEqual([])
  })

  it('leaves the stability field unknown and never borrows the SiO2 diagram', () => {
    expect(g.stabilityNote.value).toBe(NOT_REPORTED)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(JSON.stringify(g)).not.toMatch(/hemley/i)
    expect(JSON.stringify(g)).not.toMatch(/quartz/i)
    expect(JSON.stringify(g)).not.toMatch(/SiO2/i)
  })

  it('reports evaporite occurrence and the handbook association list', () => {
    expect(g.occurrence.length).toBeGreaterThan(0)
    const text = g.occurrence.map((o) => `${o.title} ${o.text}`).join(' ')
    expect(text).toMatch(/evaporite/i)
    expect(text).toMatch(/sylvite/i)
    expect(text).toMatch(/carnallite/i)
    expect(g.formation).toMatch(/evaporite/i)
  })

  it('names only handbook localities', () => {
    expect(g.localities.length).toBeGreaterThan(0)
    const names = g.localities.map((l) => l.name).join(' ')
    expect(names).toMatch(/Wieliczka/)
    expect(names).toMatch(/Carlsbad/)
    expect(names).not.toMatch(/Minas Gerais/)
  })

  it('attributes the whole block to the handbook halite entry', () => {
    expect(g.provenance.kind).toBe('literature')
    expect(g.provenance.referenceId).toBe('hom-halite')
    expect(referenceById(g.provenance.referenceId!)).toBeDefined()
  })
})

describe('halite source list', () => {
  it('resolves every id and cites the structure, handbook and nomenclature authorities', () => {
    const h = buildHaliteRecord()
    for (const id of h.sources) expect(referenceById(id)).toBeDefined()
    expect(h.sources).toContain('finger1978')
    expect(h.sources).toContain('hom-halite')
    expect(h.sources).toContain('warr2021')
  })

  it('does not reuse the quartz-specific handbook or mindat entries', () => {
    const h = buildHaliteRecord()
    expect(h.sources).not.toContain('hom')
    expect(h.sources).not.toContain('mindat')
    expect(h.sources).not.toContain('levien1980')
    expect(h.sources).not.toContain('hemley1994')
  })
})