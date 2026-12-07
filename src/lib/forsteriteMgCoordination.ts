import type { StructureData } from '../types/mineral'
import { fmtFixed } from './format'
import {
  coordinationShells,
  type CoordinationShell,
  type ElementCount,
} from './environment'
import { polyhedralDistortion } from './polyhedral'
import {
  evaluateForsteriteMgDistortion,
  type MgMetricComparison,
  type MgSiteName,
  type SiteDirection,
} from './forsteriteMgDistortion'

export const MG_COORDINATION_QUESTION =
  'How do the local Mg–O coordination environments of Mg1 and Mg2 differ in forsterite, ' +
  'and how do the observed differences relate to the contrasting distortion metrics ' +
  'reported in Investigation 2?'

export type MgQuantityId =
  | 'mean'
  | 'min'
  | 'max'
  | 'range'
  | 'angleMin'
  | 'angleMax'
  | 'angleSpan'

export interface MgBond {
  ligandSite: string
  length: number
}

export interface MgCoordinationSite {
  label: MgSiteName
  element: string
  multiplicity: number
  coordination: number
  ligandCounts: ElementCount[]
  bonds: MgBond[]
  mean: number
  min: number
  max: number
  range: number
  angleCount: number
  angleMin: number
  angleMax: number
  angleSpan: number
}

export interface MgQuantityComparison {
  id: MgQuantityId
  label: string
  unit: string
  decimals: number
  mg1: number
  mg2: number
  difference: number
  larger: SiteDirection
}

export type ForsteriteMgCoordinationResult =
  | {
      status: 'evaluable'
      mg1: MgCoordinationSite
      mg2: MgCoordinationSite
      comparisons: MgQuantityComparison[]
      distortionComparisons: MgMetricComparison[]
      interpretation: string[]
      supercell: string
      bondCriterion: string
    }
  | {
      status: 'not-evaluable'
      reason: string
      conclusion: string
    }

const SITE_NAMES: readonly MgSiteName[] = ['Mg1', 'Mg2']

const QUANTITY_DEFINITIONS: readonly {
  id: MgQuantityId
  label: string
  unit: string
  decimals: number
}[] = [
  { id: 'mean', label: 'Mean Mg–O', unit: 'Å', decimals: 4 },
  { id: 'min', label: 'Shortest Mg–O', unit: 'Å', decimals: 4 },
  { id: 'max', label: 'Longest Mg–O', unit: 'Å', decimals: 4 },
  { id: 'range', label: 'Bond-length range', unit: 'Å', decimals: 4 },
  { id: 'angleMin', label: 'Shortest cis O–Mg–O', unit: '°', decimals: 2 },
  { id: 'angleMax', label: 'Longest cis O–Mg–O', unit: '°', decimals: 2 },
  { id: 'angleSpan', label: 'Angular span', unit: '°', decimals: 2 },
]

function numberFor(site: MgCoordinationSite, id: MgQuantityId): number {
  return site[id]
}

function comparisonFor(
  site1: MgCoordinationSite,
  site2: MgCoordinationSite,
  id: MgQuantityId,
): MgQuantityComparison {
  const definition = QUANTITY_DEFINITIONS.find((candidate) => candidate.id === id)!
  const mg1 = numberFor(site1, id)
  const mg2 = numberFor(site2, id)
  return {
    id,
    label: definition.label,
    unit: definition.unit,
    decimals: definition.decimals,
    mg1,
    mg2,
    difference: mg2 - mg1,
    larger: mg1 === mg2 ? 'tie' : mg1 > mg2 ? 'Mg1' : 'Mg2',
  }
}

function siteLabel(structure: StructureData, ligandIndex: number): string {
  return structure.sites[ligandIndex]?.label ?? '?'
}

function observe(
  structure: StructureData,
  shell: CoordinationShell,
): MgCoordinationSite | { reason: string } {
  const label = shell.label
  if (shell.ligands.some((ligand) => ligand.element !== 'O')) {
    return {
      reason: `Site ${label} has a non-oxygen ligand, so its Mg–O bond-length distribution is not defined.`,
    }
  }
  if (shell.ligands.length !== 6) {
    return {
      reason:
        `Site ${label} has CN ${shell.ligands.length}, not the CN 6 octahedron ` +
        'required for this comparison.',
    }
  }
  const result = polyhedralDistortion(shell)
  if (!result.supported) {
    return {
      reason:
        `Site ${label} is not a supported CN 6 octahedron ` +
        `(CN ${result.coordination}: ${result.reason}).`,
    }
  }
  const metrics = result.metrics
  if (metrics.kind !== 'octahedral' || metrics.coordination !== 6) {
    return {
      reason:
        `Site ${label} reports ${metrics.kind} coordination ${metrics.coordination}, ` +
        'not a six-coordinate octahedron.',
    }
  }

  const distances = shell.ligands.map((ligand) => ligand.distance)
  const min = Math.min(...distances)
  const max = Math.max(...distances)
  // Symmetry-equivalent copies can differ in the last floating-point digit when
  // the atom order changes; 1e-9 Å is orders below the CIF's precision, so
  // rounding the sort key keeps the order stable without altering the values.
  const orderKey = (length: number) => Math.round(length * 1e9)
  const bonds = shell.ligands
    .map((ligand) => ({
      ligandSite: siteLabel(structure, ligand.siteIndex),
      length: ligand.distance,
    }))
    .sort((a, b) =>
      orderKey(a.length) === orderKey(b.length)
        ? a.ligandSite < b.ligandSite
          ? -1
          : a.ligandSite > b.ligandSite
            ? 1
            : 0
        : orderKey(a.length) - orderKey(b.length),
    )

  return {
    label: label as MgSiteName,
    element: shell.element,
    multiplicity: shell.multiplicity,
    coordination: metrics.coordination,
    ligandCounts: metrics.ligandCounts,
    bonds,
    mean: metrics.meanBondLength,
    min,
    max,
    range: max - min,
    angleCount: metrics.angleCount,
    angleMin: metrics.angleMin,
    angleMax: metrics.angleMax,
    angleSpan: metrics.angleMax - metrics.angleMin,
  }
}

function metricWithUnit(comparison: MgMetricComparison, value: number): string {
  const unit = comparison.unit === '' ? '' : comparison.unit === '%' ? '%' : ` ${comparison.unit}`
  return `${fmtFixed(value, comparison.decimals)}${unit}`
}

function metricSentence(comparison: MgMetricComparison): string {
  if (comparison.moreDistorted === 'tie') {
    return `${comparison.label} does not separate the two sites (${metricWithUnit(
      comparison,
      comparison.mg1,
    )}).`
  }
  return (
    `${comparison.label} is larger at ${comparison.moreDistorted} (` +
    `${metricWithUnit(comparison, Math.max(comparison.mg1, comparison.mg2))} versus ` +
    `${metricWithUnit(comparison, Math.min(comparison.mg1, comparison.mg2))}).`
  )
}

function interpretationFor(
  mg1: MgCoordinationSite,
  mg2: MgCoordinationSite,
  comparisons: MgQuantityComparison[],
  distortion: MgMetricComparison[],
): string[] {
  const quantity = (id: MgQuantityId) => comparisons.find((row) => row.id === id)!
  const metric = (id: string) => distortion.find((row) => row.id === id)!
  const sites: Record<MgSiteName, MgCoordinationSite> = { Mg1: mg1, Mg2: mg2 }
  const other = (site: MgSiteName): MgSiteName => (site === 'Mg1' ? 'Mg2' : 'Mg1')

  const mean = quantity('mean')
  const range = quantity('range')
  const span = quantity('angleSpan')
  const delta = metric('bondLengthDistortion')
  const lambda = metric('quadraticElongation')
  const sigma2 = metric('angularVariance')

  const meanText =
    mean.larger === 'tie'
      ? `The mean Mg–O distance is the same at both sites (${fmtFixed(mean.mg1, 4)} Å).`
      : `The mean Mg–O distance is longer at ${mean.larger} (` +
        `${fmtFixed(Math.max(mean.mg1, mean.mg2), 4)} Å versus ` +
        `${fmtFixed(Math.min(mean.mg1, mean.mg2), 4)} Å).`

  const rangeSite = range.larger === 'tie' ? null : range.larger
  const rangeText =
    rangeSite === null
      ? `The bond-length ranges are equal (${fmtFixed(range.mg1, 4)} Å).`
      : `The Mg–O bonds at ${rangeSite} also span the wider range, ` +
        `${fmtFixed(sites[rangeSite].range, 4)} Å ` +
        `(${fmtFixed(sites[rangeSite].min, 4)}–${fmtFixed(sites[rangeSite].max, 4)} Å), versus ` +
        `${fmtFixed(sites[other(rangeSite)].range, 4)} Å ` +
        `(${fmtFixed(sites[other(rangeSite)].min, 4)}–${fmtFixed(sites[other(rangeSite)].max, 4)} Å) ` +
        `at ${other(rangeSite)}.`

  const deltaText =
    `${metricSentence(delta)} Δ is a mean absolute deviation from each site's own mean bond ` +
    'length, ' +
    (rangeSite !== null && delta.moreDistorted === rangeSite
      ? `so the wider bond-length spread at ${rangeSite} is consistent with its larger Δ.`
      : 'so its ordering is not equivalent to the absolute bond-length range.')

  const lambdaText =
    `${metricSentence(lambda)} ` +
    (rangeSite !== null && lambda.moreDistorted !== rangeSite
      ? `That ordering is opposite to the absolute bond-length range, where ${rangeSite} is wider. `
      : '') +
    'λ normalises each bond to the centre-to-vertex distance of a same-volume regular ' +
    'octahedron rather than to the observed mean, so the absolute bond-length range alone ' +
    'does not determine its ordering.'

  const spanSite = span.larger === 'tie' ? null : span.larger
  const spanText =
    spanSite !== null && sigma2.moreDistorted !== 'tie' && sigma2.moreDistorted !== spanSite
      ? `, while ${spanSite} has the wider angular min–max span ` +
        `(${fmtFixed(Math.max(span.mg1, span.mg2), 2)}° versus ` +
        `${fmtFixed(Math.min(span.mg1, span.mg2), 2)}°)`
      : ''
  const sigmaText =
    `${metricSentence(sigma2)}`.replace(/\.$/, '') +
    `${spanText}. σ² is a mean squared deviation over all twelve cis O–Mg–O angles, not a ` +
    'span, so wider angular extremes do not by themselves imply a larger σ².'

  return [
    `${meanText} ${rangeText} A longer mean bond is not, by itself, evidence of greater distortion.`,
    deltaText,
    lambdaText,
    sigmaText,
    'These are descriptive associations computed from a single coordinate set. No bond length ' +
      'or angular feature is identified as the cause of a particular metric value, no metric is ' +
      'claimed to be universally superior, and the three distortion metrics do not give a ' +
      'unanimous ranking. No composite score is formed.',
  ]
}

function notEvaluable(reason: string): ForsteriteMgCoordinationResult {
  return {
    status: 'not-evaluable',
    reason,
    conclusion: `Not evaluable: ${reason} No coordination comparison is reported.`,
  }
}

export function evaluateForsteriteMgCoordination(
  structure: StructureData,
): ForsteriteMgCoordinationResult {
  const shells = coordinationShells(structure)
  const observations = SITE_NAMES.map((label) => {
    const shell = shells.find(
      (candidate) => candidate.label === label && candidate.element === 'Mg',
    )
    if (!shell) {
      return { reason: `The structure does not contain an Mg site labelled ${label}.` }
    }
    return observe(structure, shell)
  })
  for (const observation of observations) {
    if ('reason' in observation) return notEvaluable(observation.reason)
  }
  const [mg1, mg2] = observations as [MgCoordinationSite, MgCoordinationSite]

  const distortion = evaluateForsteriteMgDistortion(structure)
  if (distortion.status !== 'evaluable') {
    return notEvaluable(`The Investigation 2 comparison is not evaluable: ${distortion.reason}`)
  }

  const comparisons = QUANTITY_DEFINITIONS.map((definition) =>
    comparisonFor(mg1, mg2, definition.id),
  )
  return {
    status: 'evaluable',
    mg1,
    mg2,
    comparisons,
    distortionComparisons: distortion.comparisons,
    interpretation: interpretationFor(mg1, mg2, comparisons, distortion.comparisons),
    supercell: distortion.supercell,
    bondCriterion: distortion.bondCriterion,
  }
}