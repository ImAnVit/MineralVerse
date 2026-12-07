import { describe, expect, it } from 'vitest'
import { buildBerylRecord } from '../data/library'
import type { MineralRecord } from '../types/mineral'
import { sha256Hex } from './provenance'
import {
  BERYL_BE_SI_REGISTRATION,
  PERIODIC_TOLERANCES,
  evaluateBerylBeSiDistortion,
} from './berylBeSiDistortion'

async function bundledResult() {
  const result = await evaluateBerylBeSiDistortion([buildBerylRecord()])
  if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
  return result
}

function changedRecord(change: (record: MineralRecord) => void): MineralRecord {
  const record = buildBerylRecord()
  change(record)
  return record
}

describe('evaluateBerylBeSiDistortion — frozen identity and paired observations', () => {
  it('verifies the actual bundled CIF hash and frozen COD/AMCSD identity before analysis', async () => {
    const record = buildBerylRecord()
    const result = await evaluateBerylBeSiDistortion([record])
    expect(result.status).toBe('evaluable')
    if (result.status !== 'evaluable') throw new Error(result.reason)
    expect(await sha256Hex(record.structure.rawCif)).toBe(BERYL_BE_SI_REGISTRATION.sha256)
    expect(result.hashVerified).toBe(true)
    expect(result.registration).toMatchObject({
      id: 'beryl', codId: '9001018', amcsdId: '0001040',
      sha256: 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c',
    })
  })

  it('rejects altered raw CIF bytes even when the claimed provenance hash is unchanged', async () => {
    const record = changedRecord((changed) => {
      changed.structure.rawCif += '\n# altered\n'
    })
    const result = await evaluateBerylBeSiDistortion([record])
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toMatch(/raw CIF hash/i)
    expect(result.overall).toBe('not evaluable')
  })

  it('rejects a wrong source identity, unregistered record, duplicate or missing record', async () => {
    const wrongCod = changedRecord((record) => {
      record.structure.provenance.sourceId = '9000000'
    })
    const results = await Promise.all([
      evaluateBerylBeSiDistortion([wrongCod]),
      evaluateBerylBeSiDistortion([buildBerylRecord(), buildBerylRecord()]),
      evaluateBerylBeSiDistortion([]),
      evaluateBerylBeSiDistortion([changedRecord((record) => { record.id = 'other' })]),
    ])
    for (const result of results) {
      expect(result.status).toBe('not-evaluable')
      expect(result.overall).toBe('not evaluable')
    }
    expect(results[0].status === 'not-evaluable' && results[0].reason).toContain('9001018')
  })

  it('derives one BeO4 and one SiO4 sample with four bonds and six angles each', async () => {
    const result = await bundledResult()
    expect(result.samples.map((sample) => sample.element)).toEqual(['Be', 'Si'])
    expect(result.samples.map((sample) => sample.polyhedron)).toEqual(['BeO4', 'SiO4'])
    expect(result.samples.map((sample) => sample.siteLabel)).toEqual(['Be', 'Si'])
    expect(result.samples.map((sample) => sample.multiplicity)).toEqual([6, 12])
    for (const sample of result.samples) {
      expect(sample.coordination).toBe(4)
      expect(sample.bonds).toHaveLength(4)
      expect(sample.angles).toHaveLength(6)
      expect(sample.bonds.every((bond) => bond.element === 'O' && bond.length >= 0.4)).toBe(true)
      expect(sample.angles.every((angle) => Number.isFinite(angle.degrees))).toBe(true)
      expect(new Set(sample.angles.map((angle) => `${angle.firstLigand}:${angle.secondLigand}`)).size).toBe(6)
    }
  })

  it('retains oxygen identities and existing Si bridging classifications without inventing Be bridging', async () => {
    const result = await bundledResult()
    const [be, si] = result.samples
    expect(be.bonds.map((bond) => bond.label)).toEqual(['O2', 'O2', 'O2', 'O2'])
    expect(be.bonds.every((bond) => bond.bridging === null)).toBe(true)
    expect(si.bonds.map((bond) => bond.label)).toEqual(['O1', 'O1', 'O2', 'O2'])
    expect(si.bonds.map((bond) => bond.bridging)).toEqual([true, true, false, false])
  })

  it('reproduces frozen radial and angular observations for both tetrahedra', async () => {
    const result = await bundledResult()
    const expected = [
      {
        lengths: [1.655764624, 1.655764624, 1.655764624, 1.655764624],
        delta: 0, lambda: 1.093343, sigma2: 325.992,
      },
      {
        lengths: [1.594063844, 1.595336690, 1.618818977, 1.618818977],
        delta: 0.75053885, lambda: 1.000567422, sigma2: 1.513345994,
      },
    ]
    for (const [index, fixture] of expected.entries()) {
      const sample = result.samples[index]
      expect(sample.bonds.map((bond) => bond.length)).toEqual(
        fixture.lengths.map((length) => expect.closeTo(length, 8)),
      )
      expect(sample.metrics.bondLengthDistortion).toBeCloseTo(fixture.delta, 8)
      expect(sample.metrics.quadraticElongation).toBeCloseTo(fixture.lambda, 6)
      expect(sample.metrics.angularVariance).toBeCloseTo(fixture.sigma2, 3)
      expect(sample.bondStatistics.range).toBeCloseTo(
        sample.bondStatistics.max - sample.bondStatistics.min,
        12,
      )
      expect(sample.angleStatistics.range).toBeCloseTo(
        sample.angleStatistics.max - sample.angleStatistics.min,
        12,
      )
    }
  })
})

describe('independent metric interpretation and periodic invariance', () => {
  it('reports SiO4 as more radially distorted but BeO4 as more elongated and angularly distorted', async () => {
    const result = await bundledResult()
    expect(result.metrics.map((metric) => metric.id)).toEqual([
      'bondLengthDistortion', 'quadraticElongation', 'angularVariance',
    ])
    expect(result.metrics.map((metric) => metric.moreDistorted)).toEqual(['SiO4', 'BeO4', 'BeO4'])
    expect(result.metricOrderings).toEqual(['SiO4', 'BeO4', 'BeO4'])
    expect(result.metricsDisagree).toBe(true)
    expect(result.interpretation).toContain('disagree')
    expect(result.interpretation).toContain('radial')
    expect(result.interpretation).toContain('angular')
    expect('score' in result).toBe(false)
    expect(result.samples.every((sample) => !('score' in sample.metrics))).toBe(true)
  })

  it('verifies identities, all observations, statistics and metrics across 1×1×1 and 2×2×2', async () => {
    const result = await bundledResult()
    expect(result.periodicInvariance.status).toBe('verified')
    expect(result.periodicInvariance.supercells).toEqual(['1×1×1', '2×2×2'])
    for (const [category, difference] of Object.entries(result.periodicInvariance.maximumAbsoluteDifferences)) {
      expect(Number.isFinite(difference)).toBe(true)
      expect(difference).toBeLessThanOrEqual(PERIODIC_TOLERANCES[category as keyof typeof PERIODIC_TOLERANCES])
    }
  })

  it('reparses the verified CIF so caller-supplied coordinate mutations cannot change the analysis', async () => {
    const expected = await bundledResult()
    const record = changedRecord((changed) => {
      const be = changed.structure.atoms.find((atom) => atom.siteIndex === 0)!
      be.fract[0] += 0.001
    })
    const result = await evaluateBerylBeSiDistortion([record])
    expect(result.status).toBe('evaluable')
    if (result.status !== 'evaluable') throw new Error(result.reason)
    expect(result.hashVerified).toBe(true)
    expect(result.samples).toEqual(expected.samples)
    expect(result.metrics).toEqual(expected.metrics)
  })

  it('reparses the verified CIF so caller-supplied lattice mutations cannot change or reject the analysis', async () => {
    const expected = await bundledResult()
    const record = changedRecord((changed) => {
      changed.structure.lattice = {
        ...changed.structure.lattice,
        a: changed.structure.lattice.a * 10,
        b: changed.structure.lattice.b * 10,
        c: changed.structure.lattice.c * 10,
      }
      changed.structure.volume *= 1000
    })
    const result = await evaluateBerylBeSiDistortion([record])
    expect(result.status).toBe('evaluable')
    if (result.status !== 'evaluable') throw new Error(result.reason)
    expect(result.samples).toEqual(expected.samples)
    expect(result.metrics).toEqual(expected.metrics)
  })

  it('distinguishes symmetry-equivalent oxygen copies by normalized relative image offsets', async () => {
    const result = await bundledResult()
    for (const sample of result.samples) {
      expect(sample.bonds).toHaveLength(4)
      expect(sample.bonds.every((bond) => Array.isArray(bond.relativeOffset) && bond.relativeOffset.length === 3)).toBe(true)
      expect(new Set(sample.bonds.map((bond) => JSON.stringify(bond.relativeOffset))).size).toBe(4)
    }
  })
})
