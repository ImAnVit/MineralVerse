import { describe, expect, it } from 'vitest'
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
} from '../data/library'
import {
  SITE_SYMMETRY_DISTORTION_LIMITATIONS,
  SITE_SYMMETRY_DISTORTION_QUESTION,
  SITE_SYMMETRY_DISTORTION_REGISTRATION,
  evaluateSiteSymmetryDistortion,
  type SiteSymmetryDistortionResult,
} from './siteSymmetryDistortion'

const records = [
  buildQuartzRecord(),
  buildHaliteRecord(),
  buildCalciteRecord(),
  buildBerylRecord(),
  buildRutileRecord(),
  buildGypsumRecord(),
  buildPyriteRecord(),
  buildForsteriteRecord(),
  buildGrossularRecord(),
]

async function evaluate(): Promise<Extract<SiteSymmetryDistortionResult, { status: 'evaluable' }>> {
  const result = await evaluateSiteSymmetryDistortion(records)
  if (result.status !== 'evaluable') throw new Error(result.reason)
  return result
}

function observation(result: Awaited<ReturnType<typeof evaluate>>, mineralId: string, label: string) {
  const site = result.observations.find((item) => item.mineralId === mineralId && item.siteLabel === label)
  if (!site) throw new Error(`Missing ${mineralId}:${label}`)
  return site
}

describe('P1.38 site symmetry versus polyhedral distortion', () => {
  it('freezes all nine source identities and the descriptive question', () => {
    expect(SITE_SYMMETRY_DISTORTION_REGISTRATION.map((source) => source.id)).toEqual([
      'quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular',
    ])
    expect(SITE_SYMMETRY_DISTORTION_QUESTION).toContain('site symmetry')
    expect(SITE_SYMMETRY_DISTORTION_QUESTION).toContain('polyhedral distortion')
    expect(SITE_SYMMETRY_DISTORTION_LIMITATIONS.join(' ')).toContain('not independent observations')
  })

  it('joins all 33 sites and admits exactly the 21 finite supported environments', async () => {
    const result = await evaluate()
    expect(result.sourceChecks).toHaveLength(9)
    expect(result.sourceChecks.every((source) => source.hashVerified && source.byteLengthVerified)).toBe(true)
    expect(result.observations).toHaveLength(33)
    expect(result.eligibleObservations).toHaveLength(21)
    expect(result.exclusions).toHaveLength(12)
    expect(result.eligibleObservations.every((site) => site.eligible)).toBe(true)
    expect(result.eligibleObservations.every((site) => site.symmetry.classification !== null)).toBe(true)
    expect(result.eligibleObservations.every((site) => Number.isFinite(site.metrics.delta))).toBe(true)
    expect(result.eligibleObservations.every((site) => Number.isFinite(site.metrics.sigma2))).toBe(true)
  })

  it('preserves the three existing metrics and the trigonal-oxyanion λ null', async () => {
    const result = await evaluate()
    const quartz = observation(result, 'quartz-alpha', 'Si')
    expect(quartz.symmetry.classification).toBe('2')
    expect(quartz.symmetry.stabilizerOrder).toBe(2)
    expect(quartz.coordination.kind).toBe('tetrahedral')
    expect(quartz.coordination.ligandCounts).toEqual([{ element: 'O', count: 4 }])
    expect(quartz.metrics.delta).toBeCloseTo(0.280483, 6)
    expect(quartz.metrics.lambda).toBeCloseTo(1.000189, 6)
    expect(quartz.metrics.sigma2).toBeCloseTo(0.678492, 6)

    const calciteCarbon = observation(result, 'calcite', 'C')
    expect(calciteCarbon.coordination.kind).toBe('trigonal-oxyanion')
    expect(calciteCarbon.metrics.lambda).toBeNull()
    expect(calciteCarbon.metricEligibility.lambda).toBe(false)
    expect(calciteCarbon.metricEligibility.delta).toBe(true)
    expect(calciteCarbon.metricEligibility.sigma2).toBe(true)
  })

  it('records unsupported and non-oxyanion exclusions without fabricating metrics', async () => {
    const result = await evaluate()
    const quartzOxygen = observation(result, 'quartz-alpha', 'O')
    expect(quartzOxygen.eligible).toBe(false)
    expect(quartzOxygen.metrics).toBeNull()
    expect(quartzOxygen.exclusionReasons.join(' ')).toContain('unsupported')

    const calciteOxygen = observation(result, 'calcite', 'O')
    expect(calciteOxygen.eligible).toBe(false)
    expect(calciteOxygen.metrics).toBeNull()
    expect(calciteOxygen.exclusionReasons.join(' ')).toContain('only at an oxyanion centre')
  })

  it('identifies SiO4 as the only adequate primary stratum and two supporting strata', async () => {
    const result = await evaluate()
    expect(result.verdict).toBe('CONDITIONAL GO')
    expect(result.primaryStratumId).toBe('tetrahedral|Si|O4')
    expect(result.supportingStratumIds).toEqual(['octahedral|Al|O6', 'octahedral|Mg|O6'])

    const sio4 = result.strata.find((stratum) => stratum.id === result.primaryStratumId)!
    expect(sio4.siteCount).toBe(4)
    expect(sio4.mineralCount).toBe(4)
    expect(sio4.symmetryClasses.map((item) => item.classification).sort()).toEqual(['-4', '2', 'm'])
    expect(sio4.orderingConsistency).toBe('inconsistent')

    const alo6 = result.strata.find((stratum) => stratum.id === 'octahedral|Al|O6')!
    expect(alo6.siteCount).toBe(2)
    expect(alo6.orderingConsistency).toBe('consistent')
    const mgo6 = result.strata.find((stratum) => stratum.id === 'octahedral|Mg|O6')!
    expect(mgo6.siteCount).toBe(2)
    expect(mgo6.orderingConsistency).toBe('inconsistent')
  })

  it('reports within-class cross-mineral variation rather than a monotonic symmetry law', async () => {
    const result = await evaluate()
    const sameClass = result.sameClassComparisons.find((item) => item.stratumId === 'tetrahedral|Si|O4' && item.classification === 'm')
    expect(sameClass).toBeDefined()
    expect(sameClass!.siteRefs.map((site) => site.mineralId).sort()).toEqual(['beryl', 'forsterite'])
    expect(sameClass!.metrics.sigma2.max - sameClass!.metrics.sigma2.min).toBeGreaterThan(40)
    expect(result.findings.join(' ')).toContain('does not establish a monotonic')
    expect(result.findings.join(' ')).toContain('metric orderings differ')
  })

  it('is deterministic and keeps full-precision metric values', async () => {
    const first = await evaluate()
    const second = await evaluate()
    expect(second).toEqual(first)
    const forsteriteMg1 = observation(first, 'forsterite', 'Mg1')
    expect(forsteriteMg1.metrics!.delta).toBeCloseTo(1.176702, 6)
    expect(forsteriteMg1.metrics!.lambda).toBeCloseTo(1.027187, 6)
    expect(forsteriteMg1.metrics!.sigma2).toBeCloseTo(96.304924, 6)
  })

  it('refuses a changed CIF rather than analysing a non-frozen source', async () => {
    const changed = structuredClone(records)
    changed[0].structure.rawCif += '\n# altered\n'
    const result = await evaluateSiteSymmetryDistortion(changed)
    expect(result.status).toBe('not-evaluable')
    expect(result.reason).toContain('quartz-alpha')
    expect(result.observations).toHaveLength(0)
    expect(result.eligibleObservations).toHaveLength(0)
    expect(result.verdict).toBe('NOT EVALUABLE')
  })

  it('refuses an incomplete frozen corpus', async () => {
    const result = await evaluateSiteSymmetryDistortion(records.slice(0, 8))
    expect(result.status).toBe('not-evaluable')
    expect(result.reason).toContain('grossular')
    expect(result.observations).toHaveLength(0)
  })
})
