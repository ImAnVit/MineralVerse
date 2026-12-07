import { describe, expect, it } from 'vitest'
import { buildForsteriteRecord } from '../data/library'
import { distortionAnalysis } from './polyhedral'
import { evaluateForsteriteMgDistortion } from './forsteriteMgDistortion'
import { evaluateForsteriteMgCoordination } from './forsteriteMgCoordination'
import type { StructureData } from '../types/mineral'

function forsterite(): StructureData {
  return buildForsteriteRecord().structure
}

function evaluable(structure: StructureData) {
  const result = evaluateForsteriteMgCoordination(structure)
  if (result.status !== 'evaluable') throw new Error(`expected evaluable, got: ${result.reason}`)
  return result
}

function comparison(result: ReturnType<typeof evaluable>, id: string) {
  const row = result.comparisons.find((candidate) => candidate.id === id)
  if (!row) throw new Error(`No comparison "${id}"`)
  return row
}

describe('evaluateForsteriteMgCoordination — site retrieval', () => {
  it('retrieves both Mg sites with six oxygen ligands and CN 6', () => {
    const result = evaluable(forsterite())
    for (const site of [result.mg1, result.mg2]) {
      expect(site.element).toBe('Mg')
      expect(site.multiplicity).toBe(4)
      expect(site.coordination).toBe(6)
      expect(site.ligandCounts).toEqual([{ element: 'O', count: 6 }])
      expect(site.bonds).toHaveLength(6)
      expect(site.bonds.every((bond) => bond.length > 0)).toBe(true)
    }
    expect(result.mg1.label).toBe('Mg1')
    expect(result.mg2.label).toBe('Mg2')
  })

  it('orders the individual bonds by ascending length, independent of atom order', () => {
    const structure = forsterite()
    const forward = evaluable(structure)
    const reversed = evaluable({
      ...structure,
      atoms: [...structure.atoms].reverse(),
    })
    for (const key of ['mg1', 'mg2'] as const) {
      const bonds = forward[key].bonds
      for (let i = 1; i < bonds.length; i++) {
        expect(bonds[i].length).toBeGreaterThanOrEqual(bonds[i - 1].length)
      }
      expect(reversed[key].bonds.map((bond) => bond.ligandSite)).toEqual(
        bonds.map((bond) => bond.ligandSite),
      )
      reversed[key].bonds.forEach((bond, i) => {
        expect(bond.length).toBeCloseTo(bonds[i].length, 10)
      })
    }
    expect(forward.mg1.bonds.map((bond) => bond.ligandSite)).toEqual([
      'O2', 'O2', 'O1', 'O1', 'O3', 'O3',
    ])
    expect(forward.mg2.bonds.map((bond) => bond.ligandSite)).toEqual([
      'O2', 'O3', 'O3', 'O1', 'O3', 'O3',
    ])
  })
})

describe('evaluateForsteriteMgCoordination — bond-length statistics', () => {
  it('reports the individual Mg–O distances from the engine', () => {
    const result = evaluable(forsterite())
    const mg1 = result.mg1.bonds.map((bond) => bond.length)
    const mg2 = result.mg2.bonds.map((bond) => bond.length)
    expect(mg1).toHaveLength(6)
    expect(mg2).toHaveLength(6)
    expect(mg1[0]).toBeCloseTo(2.0682591823597063, 10)
    expect(mg1[2]).toBeCloseTo(2.0845129081896929, 10)
    expect(mg1[4]).toBeCloseTo(2.1318495091965577, 10)
    expect(mg2[0]).toBeCloseTo(2.0512088607696684, 10)
    expect(mg2[1]).toBeCloseTo(2.0670147678083484, 10)
    expect(mg2[3]).toBeCloseTo(2.1820765356142595, 10)
    expect(mg2[4]).toBeCloseTo(2.2143613082269753, 10)
  })

  it('reports mean, minimum, maximum and range exactly as the engine defines them', () => {
    const result = evaluable(forsterite())
    expect(result.mg1.mean).toBe(2.094873866581986)
    expect(result.mg2.mean).toBe(2.132672924742429)
    expect(result.mg1.min).toBeCloseTo(2.0682591823597063, 12)
    expect(result.mg1.max).toBeCloseTo(2.1318495091965577, 12)
    expect(result.mg1.range).toBeCloseTo(0.0635903268368514, 12)
    expect(result.mg2.min).toBeCloseTo(2.0512088607696684, 12)
    expect(result.mg2.max).toBeCloseTo(2.2143613082269753, 12)
    expect(result.mg2.range).toBeCloseTo(0.16315244745730695, 12)
    const mean = comparison(result, 'mean')
    expect(mean.difference).toBeCloseTo(0.037799058160443, 12)
    expect(mean.larger).toBe('Mg2')
    const range = comparison(result, 'range')
    expect(range.difference).toBeCloseTo(0.09956212062045555, 12)
    expect(range.larger).toBe('Mg2')
  })
})

describe('evaluateForsteriteMgCoordination — octahedral angles', () => {
  it('reuses the P1.19 cis-angle calculations unchanged', () => {
    const structure = forsterite()
    const result = evaluable(structure)
    const analysis = distortionAnalysis(structure)
    for (const label of ['Mg1', 'Mg2']) {
      const metrics = analysis.sites.find((site) => site.label === label)!.result
      if (!metrics.supported) throw new Error('expected support')
      const site = label === 'Mg1' ? result.mg1 : result.mg2
      expect(site.angleCount).toBe(metrics.metrics.angleCount)
      expect(site.angleMin).toBe(metrics.metrics.angleMin)
      expect(site.angleMax).toBe(metrics.metrics.angleMax)
      expect(site.angleSpan).toBeCloseTo(
        metrics.metrics.angleMax - metrics.metrics.angleMin,
        12,
      )
    }
    expect(result.mg1.angleCount).toBe(12)
    expect(result.mg1.angleMin).toBeCloseTo(74.8389954218493, 12)
    expect(result.mg1.angleMax).toBeCloseTo(105.1610045781507, 12)
    expect(result.mg2.angleMin).toBeCloseTo(71.7119748163864, 12)
    expect(result.mg2.angleMax).toBeCloseTo(109.97474138695223, 12)
    expect(comparison(result, 'angleSpan').larger).toBe('Mg2')
  })
})

describe('evaluateForsteriteMgCoordination — consistency and interpretation', () => {
  it('is consistent with the P1.22 distortion comparison', () => {
    const structure = forsterite()
    const coordination = evaluable(structure)
    const distortion = evaluateForsteriteMgDistortion(structure)
    if (distortion.status !== 'evaluable') throw new Error('expected evaluable P1.22 result')
    expect(coordination.mg1.mean).toBe(distortion.mg1.meanBondLength)
    expect(coordination.mg2.mean).toBe(distortion.mg2.meanBondLength)
    expect(coordination.distortionComparisons).toEqual(distortion.comparisons)
    const byId = new Map(distortion.comparisons.map((row) => [row.id, row]))
    expect(byId.get('bondLengthDistortion')!.moreDistorted).toBe('Mg2')
    expect(byId.get('quadraticElongation')!.moreDistorted).toBe('Mg1')
    expect(byId.get('angularVariance')!.moreDistorted).toBe('Mg1')
  })

  it('states the observed differences and relates them to the metric directions', () => {
    const result = evaluable(forsterite())
    const text = result.interpretation.join(' ')
    expect(text).toContain('longer at Mg2')
    expect(text).toContain('A longer mean bond is not')
    expect(text).toContain('wider range')
    expect(text).toContain('Baur distortion Δ is larger at Mg2')
    expect(text).toContain('consistent with its larger Δ')
    expect(text).toContain('Quadratic elongation λ is larger at Mg1')
    expect(text).toContain('Angle variance σ² is larger at Mg1')
    expect(text).toContain('wider angular min–max span')
    expect(text).toMatch(/no composite score/i)
    expect(text).toMatch(/descriptive associations/i)
  })
})

describe('evaluateForsteriteMgCoordination — explicit not-evaluable results', () => {
  it('refuses when Mg1 is absent', () => {
    const structure = forsterite()
    const result = evaluateForsteriteMgCoordination({
      ...structure,
      atoms: structure.atoms.filter((atom) => atom.label !== 'Mg1'),
    })
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('Mg1')
    expect(result.conclusion).toMatch(/not evaluable/i)
    expect('mg1' in result).toBe(false)
  })

  it('refuses when Mg1 is not a supported CN 6 octahedron', () => {
    const structure = forsterite()
    const result = evaluateForsteriteMgCoordination({
      ...structure,
      atoms: structure.atoms.filter((atom) => atom.label !== 'O3'),
    })
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('Mg1')
    expect(result.reason).toContain('CN')
    expect('mg2' in result).toBe(false)
  })
})