import type { StructureData } from '../types/mineral'
import { distortionAnalysis, type PolyhedralResult } from './polyhedral'

export const MG_DISTORTION_QUESTION =
  'Within forsterite, do the Baur distortion index Δ, quadratic elongation λ and angle ' +
  'variance σ² agree on which of the two inequivalent MgO6 octahedra is more distorted?'

export type MgSiteName = 'Mg1' | 'Mg2'
export type SiteDirection = MgSiteName | 'tie'
export type MgMetricId = 'bondLengthDistortion' | 'quadraticElongation' | 'angularVariance'

export interface MgMetricDefinition {
  id: MgMetricId
  label: string
  symbol: string
  unit: string
  decimals: number
}

export const MG_METRIC_DEFINITIONS: readonly MgMetricDefinition[] = [
  { id: 'bondLengthDistortion', label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 4 },
  { id: 'quadraticElongation', label: 'Quadratic elongation λ', symbol: 'λ', unit: '', decimals: 6 },
  { id: 'angularVariance', label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 3 },
]

export interface MgSiteObservation {
  label: MgSiteName
  element: string
  multiplicity: number
  kind: 'octahedral'
  coordination: number
  ligands: { element: string; count: number }[]
  angleCount: number
  meanBondLength: number
  bondLengthDistortion: number
  quadraticElongation: number
  angularVariance: number
}

export interface MgMetricComparison {
  id: MgMetricId
  label: string
  symbol: string
  unit: string
  decimals: number
  mg1: number
  mg2: number
  difference: number
  moreDistorted: SiteDirection
}

export type ForsteriteMgDistortionResult =
  | {
      status: 'evaluable'
      mg1: MgSiteObservation
      mg2: MgSiteObservation
      comparisons: MgMetricComparison[]
      unanimous: boolean
      conclusion: string
      supercell: string
      bondCriterion: string
    }
  | {
      status: 'not-evaluable'
      reason: string
      conclusion: string
    }

const SITE_NAMES: readonly MgSiteName[] = ['Mg1', 'Mg2']

function findMgSite(
  analysis: ReturnType<typeof distortionAnalysis>,
  label: MgSiteName,
): { result: PolyhedralResult; multiplicity: number; element: string } | null {
  const site = analysis.sites.find(
    (candidate) => candidate.label === label && candidate.element === 'Mg',
  )
  if (!site) return null
  return { result: site.result, multiplicity: site.multiplicity, element: site.element }
}

function observe(
  analysis: ReturnType<typeof distortionAnalysis>,
  label: MgSiteName,
): MgSiteObservation | { reason: string } {
  const site = findMgSite(analysis, label)
  if (!site) {
    return { reason: `The structure does not contain an Mg site labelled ${label}.` }
  }
  if (!site.result.supported) {
    return {
      reason:
        `Site ${label} is not a supported CN 6 octahedron ` +
        `(CN ${site.result.coordination}: ${site.result.reason}).`,
    }
  }
  const metrics = site.result.metrics
  if (metrics.kind !== 'octahedral' || metrics.coordination !== 6) {
    return {
      reason:
        `Site ${label} reports ${metrics.kind} coordination ${metrics.coordination}, ` +
        'not a six-coordinate octahedron.',
    }
  }
  if (metrics.quadraticElongation === null) {
    return { reason: `Site ${label} does not report a quadratic elongation.` }
  }
  return {
    label,
    element: site.element,
    multiplicity: site.multiplicity,
    kind: 'octahedral',
    coordination: metrics.coordination,
    ligands: metrics.ligandCounts,
    angleCount: metrics.angleCount,
    meanBondLength: metrics.meanBondLength,
    bondLengthDistortion: metrics.bondLengthDistortion,
    quadraticElongation: metrics.quadraticElongation,
    angularVariance: metrics.angularVariance,
  }
}

function compare(
  id: MgMetricId,
  mg1: MgSiteObservation,
  mg2: MgSiteObservation,
): MgMetricComparison {
  const definition = MG_METRIC_DEFINITIONS.find((candidate) => candidate.id === id)!
  const first = mg1[id]
  const second = mg2[id]
  return {
    id,
    label: definition.label,
    symbol: definition.symbol,
    unit: definition.unit,
    decimals: definition.decimals,
    mg1: first,
    mg2: second,
    difference: second - first,
    moreDistorted: first === second ? 'tie' : first > second ? 'Mg1' : 'Mg2',
  }
}

function conclusionFor(comparisons: MgMetricComparison[]): {
  unanimous: boolean
  conclusion: string
} {
  const ranked = comparisons.filter((comparison) => comparison.moreDistorted !== 'tie')
  const unanimous =
    ranked.length === comparisons.length &&
    comparisons.every((comparison) => comparison.moreDistorted === comparisons[0].moreDistorted)

  const statements = comparisons.map((comparison) =>
    comparison.moreDistorted === 'tie'
      ? `${comparison.label} does not separate the two sites`
      : `${comparison.label} indicates greater distortion for ${comparison.moreDistorted}`,
  )
  const summary = unanimous
    ? `All three metrics rank ${comparisons[0].moreDistorted} as more distorted.`
    : 'The three metrics do not produce a unanimous ranking, so neither site is identified as ' +
      'more distorted overall.'
  return {
    unanimous,
    conclusion: `${statements.join('; ')}. ${summary} No composite score is formed.`,
  }
}

function notEvaluable(reason: string): ForsteriteMgDistortionResult {
  return {
    status: 'not-evaluable',
    reason,
    conclusion: `Not evaluable: ${reason} No Mg-site ranking is reported.`,
  }
}

export function evaluateForsteriteMgDistortion(
  structure: StructureData,
): ForsteriteMgDistortionResult {
  const analysis = distortionAnalysis(structure)
  const observations = SITE_NAMES.map((label) => observe(analysis, label))
  for (const observation of observations) {
    if ('reason' in observation) return notEvaluable(observation.reason)
  }
  const [mg1, mg2] = observations as [MgSiteObservation, MgSiteObservation]

  const comparisons = MG_METRIC_DEFINITIONS.map((definition) =>
    compare(definition.id, mg1, mg2),
  )
  return {
    status: 'evaluable',
    mg1,
    mg2,
    comparisons,
    ...conclusionFor(comparisons),
    supercell: analysis.supercell,
    bondCriterion: analysis.bondCriterion,
  }
}