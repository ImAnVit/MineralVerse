import { describe, expect, it } from 'vitest'
import {
  buildBerylRecord,
  buildForsteriteRecord,
  buildGrossularRecord,
  buildQuartzRecord,
} from '../data/library'
import type { MineralRecord } from '../types/mineral'
import {
  decideOverallOutcome,
  evaluateSiOConnectivityDistortion,
  type MetricOutcome,
} from './sioConnectivityDistortion'

const records = [
  buildQuartzRecord(),
  buildBerylRecord(),
  buildForsteriteRecord(),
  buildGrossularRecord(),
]

function bundledResult() {
  const result = evaluateSiOConnectivityDistortion(records)
  if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
  return result
}

function withChangedHash(record: MineralRecord): MineralRecord {
  return {
    ...record,
    structure: {
      ...record.structure,
      provenance: { ...record.structure.provenance, sha256: '0'.repeat(64) },
    },
  }
}

describe('evaluateSiOConnectivityDistortion — frozen sample', () => {
  it('evaluates exactly the four registered records in frozen order', () => {
    const result = evaluateSiOConnectivityDistortion([...records].reverse())
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    expect(result.samples.map((sample) => sample.id)).toEqual([
      'quartz-alpha',
      'beryl',
      'forsterite',
      'grossular',
    ])
    expect(result.samples.map((sample) => sample.codId)).toEqual([
      '9000775',
      '9001018',
      '9000319',
      '9000439',
    ])
    expect(result.samples.map((sample) => sample.amcsdId)).toEqual([
      '0000789',
      '0001040',
      '0000328',
      '0000450',
    ])
  })

  it('derives one CN4 SiO4 observation per structure from the production engines', () => {
    const result = bundledResult()
    expect(result.samples.map((sample) => sample.bridgingCount)).toEqual([4, 2, 0, 0])
    expect(result.samples.map((sample) => sample.multiplicity)).toEqual([3, 12, 4, 24])
    expect(result.samples.map((sample) => sample.coordination)).toEqual([4, 4, 4, 4])
    expect(result.samples.map((sample) => sample.angles)).toHaveLength(4)
    for (const sample of result.samples) {
      expect(sample.bonds).toHaveLength(4)
      expect(sample.angles).toHaveLength(6)
      expect(sample.bonds.every((bond) => bond.element === 'O')).toBe(true)
      expect(sample.bonds.filter((bond) => bond.bridging)).toHaveLength(sample.bridgingCount)
      expect(sample.angles.every((angle) => Number.isFinite(angle.degrees))).toBe(true)
    }
  })

  it('preserves the frozen Si–O lengths and bridging assignments', () => {
    const result = bundledResult()
    const expected = [
      {
        labels: ['O', 'O', 'O', 'O'],
        lengths: [1.6046, 1.6046, 1.6137, 1.6137],
        bridging: [true, true, true, true],
      },
      {
        labels: ['O1', 'O1', 'O2', 'O2'],
        lengths: [1.5941, 1.5953, 1.6188, 1.6188],
        bridging: [true, true, false, false],
      },
      {
        labels: ['O1', 'O2', 'O3', 'O3'],
        lengths: [1.6149, 1.653, 1.6353, 1.6353],
        bridging: [false, false, false, false],
      },
    ]
    for (const [index, fixture] of expected.entries()) {
      const bonds = result.samples[index].bonds
      expect(bonds.map((bond) => bond.label)).toEqual(fixture.labels)
      expect(bonds.map((bond) => bond.length)).toEqual(
        fixture.lengths.map((length) => expect.closeTo(length, 4)),
      )
      expect(bonds.map((bond) => bond.bridging)).toEqual(fixture.bridging)
    }
    expect(result.samples[3].bonds.map((bond) => bond.length)).toEqual(
      result.samples[3].bonds.map(() => expect.closeTo(1.6469, 4)),
    )
  })

  it('reproduces the independently checked P1.27 regression metrics', () => {
    const result = bundledResult()
    const expected = [
      { delta: 0.280483151, lambda: 1.000189257, sigma2: 0.678491989, mean: 1.6091449353 },
      { delta: 0.75053885, lambda: 1.000567422, sigma2: 1.513345994, mean: 1.6067596221 },
      { delta: 0.604179177, lambda: 1.011108615, sigma2: 49.0834876, mean: 1.6346495942 },
      { delta: 0, lambda: 1.007298275, sigma2: 29.5882357, mean: 1.6469148334 },
    ]
    for (const [index, fixture] of expected.entries()) {
      const sample = result.samples[index]
      expect(sample.metrics.bondLengthDistortion).toBeCloseTo(fixture.delta, 8)
      expect(sample.metrics.quadraticElongation).toBeCloseTo(fixture.lambda, 9)
      expect(sample.metrics.angularVariance).toBeCloseTo(fixture.sigma2, 6)
      expect(sample.bondStatistics.mean).toBeCloseTo(fixture.mean, 9)
      expect(sample.bondStatistics.range).toBeCloseTo(sample.bondStatistics.max - sample.bondStatistics.min, 12)
      expect(sample.angleStatistics.range).toBeCloseTo(
        sample.angleStatistics.max - sample.angleStatistics.min,
        12,
      )
      expect(sample.metrics.referenceDistance).toBeGreaterThan(0)
    }
  })

  it('keeps the three metrics separate and forms no composite score', () => {
    const result = bundledResult()
    expect(result.metrics.map((metric) => metric.id)).toEqual([
      'bondLengthDistortion',
      'quadraticElongation',
      'angularVariance',
    ])
    expect(result.metrics.map((metric) => metric.status)).toEqual([
      'not supported',
      'supported',
      'supported',
    ])
    expect(result.overall).toBe('supported')
    expect('score' in result).toBe(false)
    expect(result.samples.every((sample) => !('score' in sample.metrics))).toBe(true)
  })
})

describe('metric category separation and overall decision', () => {
  it('uses strict separation between adjacent 4, 2 and 0 bridging categories', () => {
    const result = bundledResult()
    expect(result.metrics.map((metric) => metric.separations)).toEqual([
      [
        { from: 4, to: 2, separated: true },
        { from: 2, to: 0, separated: false },
      ],
      [
        { from: 4, to: 2, separated: true },
        { from: 2, to: 0, separated: true },
      ],
      [
        { from: 4, to: 2, separated: true },
        { from: 2, to: 0, separated: true },
      ],
    ])
  })

  it('applies validation failure before every valid metric outcome', () => {
    const metrics = [
      { id: 'bondLengthDistortion', status: 'not supported' },
      { id: 'quadraticElongation', status: 'supported' },
      { id: 'angularVariance', status: 'supported' },
    ] satisfies MetricOutcome[]
    expect(decideOverallOutcome(metrics, false)).toBe('not evaluable')
  })

  it('supports only lambda and sigma2 when delta is not supported', () => {
    const metrics = [
      { id: 'bondLengthDistortion', status: 'not supported' },
      { id: 'quadraticElongation', status: 'supported' },
      { id: 'angularVariance', status: 'supported' },
    ] satisfies MetricOutcome[]
    expect(decideOverallOutcome(metrics, true)).toBe('supported')
    for (const replacement of ['supported', 'not evaluable'] as const) {
      expect(
        decideOverallOutcome(
          metrics.map((metric) =>
            metric.id === 'bondLengthDistortion' ? { ...metric, status: replacement } : metric,
          ),
          true,
        ),
      ).toBe('not supported')
    }
  })

  it('does not support any other valid combination', () => {
    const metrics = [
      { id: 'bondLengthDistortion', status: 'not supported' },
      { id: 'quadraticElongation', status: 'supported' },
      { id: 'angularVariance', status: 'not supported' },
    ] satisfies MetricOutcome[]
    expect(decideOverallOutcome(metrics, true)).toBe('not supported')
  })
})

describe('periodic invariance', () => {
  it('matches every bond, angle, statistic and metric between 1×1×1 and 2×2×2', () => {
    const result = bundledResult()
    expect(result.periodicInvariance.status).toBe('verified')
    expect(result.periodicInvariance.supercells).toEqual(['1×1×1', '2×2×2'])
    expect(Object.values(result.periodicInvariance.maximumAbsoluteDifferences).every(
      (difference) => difference === 0,
    )).toBe(true)
  })
})

describe('refusal to conclude', () => {
  it('rejects a registered record whose source hash differs', () => {
    const result = evaluateSiOConnectivityDistortion([
      records[0],
      withChangedHash(records[1]),
      records[2],
      records[3],
    ])
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('beryl')
    expect(result.reason).toMatch(/hash/i)
    expect(result.overall).toBe('not evaluable')
  })

  it('rejects a registered record with the wrong COD identity', () => {
    const changed = {
      ...records[2],
      structure: {
        ...records[2].structure,
        provenance: { ...records[2].structure.provenance, sourceId: '9000000' },
      },
    }
    const result = evaluateSiOConnectivityDistortion([records[0], records[1], changed, records[3]])
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('forsterite')
    expect(result.reason).toMatch(/9000319/)
  })

  it('rejects a missing, duplicate or unregistered sample', () => {
    for (const changed of [records.slice(1), [...records, records[0]], [...records.slice(0, 3), buildQuartzRecord()]]) {
      const result = evaluateSiOConnectivityDistortion(changed)
      expect(result.status).toBe('not-evaluable')
      if (result.status !== 'not-evaluable') throw new Error('unreachable')
      expect(result.overall).toBe('not evaluable')
    }
  })

  it('rejects a structure with no silicon tetrahedron', () => {
    const structure = records[0].structure
    const changed: MineralRecord = {
      ...records[0],
      structure: {
        ...structure,
        lattice: { ...structure.lattice, a: structure.lattice.a * 10, b: structure.lattice.b * 10, c: structure.lattice.c * 10 },
        volume: structure.volume * 1000,
      },
    }
    const result = evaluateSiOConnectivityDistortion([changed, records[1], records[2], records[3]])
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('quartz-alpha')
    expect(result.reason).toMatch(/tetrahedr|SiO4/i)
  })
})
