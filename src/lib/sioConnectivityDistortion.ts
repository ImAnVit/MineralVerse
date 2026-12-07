import type { MineralRecord } from '../types/mineral'
import { angleAt, bondCutoff } from './crystal'
import { BOND_CRITERION, coordinationShells, type CoordinationShell } from './environment'
import { polyhedralDistortion, type PolyhedralMetrics } from './polyhedral'
import { silicateTetrahedra, type SilicateBond, type SilicateTetrahedron } from './silicate'

export const SIO_CONNECTIVITY_QUESTION =
  'Among the four curated SiO4 tetrahedra, does Si–O connectivity produce a consistent ordering ' +
  'of tetrahedral distortion across Baur Δ, quadratic elongation λ and angle variance σ²?'

export const SIO_CONNECTIVITY_HYPOTHESIS =
  'Decreasing Si–O bridging separates structures more clearly for λ and σ² than for Δ; ' +
  'λ and σ² follow quartz → beryl → isolated tetrahedra, while no consistent Δ ordering is expected.'

export type BridgingCount = 0 | 2 | 4
export type MetricId = 'bondLengthDistortion' | 'quadraticElongation' | 'angularVariance'
export type MetricStatus = 'supported' | 'not supported' | 'not evaluable'
export type OverallStatus = 'supported' | 'not supported' | 'not evaluable'

export interface RegisteredSample {
  id: string
  name: string
  codId: string
  amcsdId: string
  sha256: string
}

export const SIO_REGISTERED_SAMPLES: readonly RegisteredSample[] = Object.freeze([
  {
    id: 'quartz-alpha',
    name: 'α-Quartz',
    codId: '9000775',
    amcsdId: '0000789',
    sha256: '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48',
  },
  {
    id: 'beryl',
    name: 'Beryl',
    codId: '9001018',
    amcsdId: '0001040',
    sha256: 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c',
  },
  {
    id: 'forsterite',
    name: 'Forsterite',
    codId: '9000319',
    amcsdId: '0000328',
    sha256: '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd',
  },
  {
    id: 'grossular',
    name: 'Grossular',
    codId: '9000439',
    amcsdId: '0000450',
    sha256: '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8',
  },
])

export const SIO_METRIC_DEFINITIONS: readonly {
  id: MetricId
  label: string
  symbol: string
  unit: string
  decimals: number
}[] = Object.freeze([
  { id: 'bondLengthDistortion', label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 4 },
  { id: 'quadraticElongation', label: 'Quadratic elongation λ', symbol: 'λ', unit: '', decimals: 6 },
  { id: 'angularVariance', label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 3 },
])

export interface BondObservation {
  ligandSiteIndex: number
  label: string
  element: 'O'
  length: number
  bridging: boolean
}

export interface AngleObservation {
  firstLigand: number
  secondLigand: number
  firstLabel: string
  secondLabel: string
  degrees: number
}

export interface NumericStatistics {
  mean: number
  min: number
  max: number
  range: number
}

export interface SiOSample extends RegisteredSample {
  siteIndex: number
  siteLabel: string
  spaceGroupName: string
  spaceGroupNumber: number | null
  multiplicity: number
  conditions: string | null
  coordination: 4
  bridgingCount: BridgingCount
  nonBridgingCount: number
  bonds: BondObservation[]
  angles: AngleObservation[]
  bondStatistics: NumericStatistics
  angleStatistics: NumericStatistics
  metrics: PolyhedralMetrics
}

export interface MetricOutcome {
  id: MetricId
  status: MetricStatus
}

export interface MetricResult extends MetricOutcome {
  label: string
  symbol: string
  unit: string
  decimals: number
  values: { id: string; value: number }[]
  separations: { from: BridgingCount; to: BridgingCount; separated: boolean }[]
}

export interface PeriodicInvariance {
  status: 'verified'
  supercells: string[]
  maximumAbsoluteDifferences: {
    bondLengthAngstrom: number
    angleDegrees: number
    bondStatisticsAngstrom: number
    angleStatisticsDegrees: number
    baurPercent: number
    quadraticElongation: number
    angleVarianceDegreesSquared: number
    referenceDistanceAngstrom: number
  }
}

export type SiOConnectivityDistortionResult =
  | {
      status: 'evaluable'
      samples: SiOSample[]
      metrics: MetricResult[]
      overall: 'supported' | 'not supported'
      conclusion: string
      bondCriterion: string
      bondCutoffAngstrom: number
      periodicInvariance: PeriodicInvariance
    }
  | {
      status: 'not-evaluable'
      reason: string
      overall: 'not evaluable'
      conclusion: string
    }

export const PERIODIC_TOLERANCES = Object.freeze({
  bondLengthAngstrom: 1e-9,
  angleDegrees: 1e-8,
  bondStatisticsAngstrom: 1e-9,
  angleStatisticsDegrees: 1e-8,
  baurPercent: 1e-8,
  quadraticElongation: 1e-10,
  angleVarianceDegreesSquared: 1e-8,
  referenceDistanceAngstrom: 1e-9,
})

const ANGLE_PAIRS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
]

function notEvaluable(reason: string): SiOConnectivityDistortionResult {
  return {
    status: 'not-evaluable',
    reason,
    overall: 'not evaluable',
    conclusion: `Not evaluable: ${reason} No connectivity ordering is reported.`,
  }
}

function statistics(values: number[]): NumericStatistics {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { mean, min, max, range: max - min }
}

function matchLigands(
  bonds: SilicateBond[],
  shell: CoordinationShell,
): CoordinationShell | null {
  const remaining = [...shell.ligands]
  const ordered: CoordinationShell['ligands'] = []
  const sortedBonds = [...bonds].sort(
    (a, b) => a.ligandSiteIndex - b.ligandSiteIndex || a.length - b.length,
  )
  for (const bond of sortedBonds) {
    let best = -1
    let bestDifference = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const ligand = remaining[i]
      if (ligand.siteIndex !== bond.ligandSiteIndex || ligand.element !== 'O') continue
      const difference = Math.abs(ligand.distance - bond.length)
      if (difference < bestDifference) {
        best = i
        bestDifference = difference
      }
    }
    if (best < 0 || bestDifference > PERIODIC_TOLERANCES.bondLengthAngstrom) return null
    ordered.push(remaining.splice(best, 1)[0])
  }
  if (remaining.length !== 0) return null
  return { ...shell, ligands: ordered }
}

function observeSample(
  registration: RegisteredSample,
  record: MineralRecord,
  supercell: [number, number, number],
): SiOSample | string {
  const structure = record.structure
  const silicate = silicateTetrahedra(structure, supercell)
  if (silicate.tetrahedra.length !== 1) {
    return `${registration.id} does not contain exactly one supported SiO4 tetrahedron ` +
      `(${silicate.tetrahedra.length} found).`
  }
  const tetrahedron: SilicateTetrahedron = silicate.tetrahedra[0]
  if (tetrahedron.element !== 'Si' || tetrahedron.coordination !== 4 || tetrahedron.bonds.length !== 4) {
    return `${registration.id} does not have a four-coordinate silicon site with four oxygen ligands.`
  }
  if (![0, 2, 4].includes(tetrahedron.bridgingCount)) {
    return `${registration.id} has bridging count ${tetrahedron.bridgingCount}, outside the frozen 0, 2, 4 categories.`
  }
  const bonds = tetrahedron.bonds
  if (bonds.some((bond) => !Number.isFinite(bond.length) || bond.length < 0.4)) {
    return `${registration.id} has a missing or invalid Si–O bond length.`
  }

  const shell = coordinationShells(structure, supercell).find(
    (candidate) => candidate.siteIndex === tetrahedron.siteIndex && candidate.element === 'Si',
  )
  if (!shell || shell.ligands.length !== 4 || shell.ligands.some((ligand) => ligand.element !== 'O')) {
    return `${registration.id} does not have a matching CN4 oxygen coordination shell.`
  }
  const matchedShell = matchLigands(bonds, shell)
  if (!matchedShell) return `${registration.id} has inconsistent Si–O bonds between production engines.`
  const distortion = polyhedralDistortion(matchedShell)
  if (!distortion.supported) {
    return `${registration.id} has an unsupported tetrahedron: ${distortion.reason}.`
  }
  const metrics = distortion.metrics
  if (
    metrics.kind !== 'tetrahedral' ||
    metrics.coordination !== 4 ||
    metrics.angleCount !== 6 ||
    metrics.quadraticElongation === null ||
    metrics.referenceDistance === null ||
    !metrics.ligandCounts.every((ligand) => ligand.element !== 'O' || ligand.count === 4) ||
    metrics.ligandCounts.filter((ligand) => ligand.element === 'O').length !== 1
  ) {
    return `${registration.id} does not report a supported four-oxygen tetrahedron with six angles.`
  }

  const angles = ANGLE_PAIRS.map(([first, second]) => ({
    firstLigand: first,
    secondLigand: second,
    firstLabel: bonds[first].ligandLabel,
    secondLabel: bonds[second].ligandLabel,
    degrees: angleAt(matchedShell.centre, matchedShell.ligands[first].cart, matchedShell.ligands[second].cart),
  }))
  const lengths = bonds.map((bond) => bond.length)
  const angleValues = angles.map((angle) => angle.degrees)
  if ([...lengths, ...angleValues, ...Object.values(metrics)].filter((value) => typeof value === 'number').some((value) => !Number.isFinite(value))) {
    return `${registration.id} produced a non-finite geometric observation.`
  }

  return {
    ...registration,
    siteIndex: tetrahedron.siteIndex,
    siteLabel: tetrahedron.label,
    spaceGroupName: structure.spaceGroupName,
    spaceGroupNumber: structure.spaceGroupNumber,
    multiplicity: tetrahedron.multiplicity,
    conditions: structure.conditions,
    coordination: 4,
    bridgingCount: tetrahedron.bridgingCount as BridgingCount,
    nonBridgingCount: tetrahedron.nonBridgingCount,
    bonds: bonds.map((bond) => ({
      ligandSiteIndex: bond.ligandSiteIndex,
      label: bond.ligandLabel,
      element: 'O',
      length: bond.length,
      bridging: bond.siBridging,
    })),
    angles,
    bondStatistics: statistics(lengths),
    angleStatistics: statistics(angleValues),
    metrics,
  }
}

function validateRecords(records: MineralRecord[]): string | null {
  if (records.length !== SIO_REGISTERED_SAMPLES.length) {
    return `The frozen sample requires exactly ${SIO_REGISTERED_SAMPLES.length} records.`
  }
  if (new Set(records.map((record) => record.id)).size !== records.length) {
    return 'The frozen sample contains a duplicate record identity.'
  }
  for (const registration of SIO_REGISTERED_SAMPLES) {
    const record = records.find((candidate) => candidate.id === registration.id)
    if (!record) return `The frozen record ${registration.id} is missing.`
    const provenance = record.structure.provenance
    if (!record.bundled) return `${registration.id} is not a bundled record.`
    if (provenance.sourceId !== registration.codId) {
      return `${registration.id} must use COD ${registration.codId}; found ${provenance.sourceId ?? 'no source ID'}.`
    }
    if (!provenance.source.includes(`AMCSD ${registration.amcsdId}`)) {
      return `${registration.id} must identify AMCSD ${registration.amcsdId}.`
    }
    if (provenance.sha256 !== registration.sha256) {
      return `${registration.id} does not match its frozen source hash.`
    }
    if (structureSiSites(record) !== 1) {
      return `${registration.id} must contain exactly one crystallographic silicon site.`
    }
  }
  return null
}

function structureSiSites(record: MineralRecord): number {
  return record.structure.sites.filter((site) => site.element === 'Si').length
}

function sampleObservations(
  records: MineralRecord[],
  supercell: [number, number, number],
): { samples: SiOSample[] } | { reason: string } {
  const samples: SiOSample[] = []
  for (const registration of SIO_REGISTERED_SAMPLES) {
    const record = records.find((candidate) => candidate.id === registration.id)!
    const observation = observeSample(registration, record, supercell)
    if (typeof observation === 'string') return { reason: observation }
    samples.push(observation)
  }
  return { samples }
}

function periodicComparison(first: SiOSample[], second: SiOSample[]): PeriodicInvariance | string {
  const differences = {
    bondLengthAngstrom: 0,
    angleDegrees: 0,
    bondStatisticsAngstrom: 0,
    angleStatisticsDegrees: 0,
    baurPercent: 0,
    quadraticElongation: 0,
    angleVarianceDegreesSquared: 0,
    referenceDistanceAngstrom: 0,
  }
  const update = (key: keyof typeof differences, a: number, b: number) => {
    differences[key] = Math.max(differences[key], Math.abs(a - b))
  }
  for (let i = 0; i < first.length; i++) {
    const a = first[i]
    const b = second[i]
    if (
      a.id !== b.id || a.siteIndex !== b.siteIndex || a.bridgingCount !== b.bridgingCount ||
      a.bonds.length !== b.bonds.length || a.angles.length !== b.angles.length
    ) return 'Periodic expansion changed site identity, connectivity or observation counts.'
    for (let j = 0; j < a.bonds.length; j++) {
      if (a.bonds[j].ligandSiteIndex !== b.bonds[j].ligandSiteIndex || a.bonds[j].bridging !== b.bonds[j].bridging) {
        return `${a.id} changed a Si–O bond identity or bridging assignment between supercells.`
      }
      update('bondLengthAngstrom', a.bonds[j].length, b.bonds[j].length)
    }
    for (let j = 0; j < a.angles.length; j++) {
      if (a.angles[j].firstLigand !== b.angles[j].firstLigand || a.angles[j].secondLigand !== b.angles[j].secondLigand) {
        return `${a.id} changed an O–Si–O angle identity between supercells.`
      }
      update('angleDegrees', a.angles[j].degrees, b.angles[j].degrees)
    }
    for (const key of ['mean', 'min', 'max', 'range'] as const) {
      update('bondStatisticsAngstrom', a.bondStatistics[key], b.bondStatistics[key])
      update('angleStatisticsDegrees', a.angleStatistics[key], b.angleStatistics[key])
    }
    update('baurPercent', a.metrics.bondLengthDistortion, b.metrics.bondLengthDistortion)
    update('quadraticElongation', a.metrics.quadraticElongation!, b.metrics.quadraticElongation!)
    update('angleVarianceDegreesSquared', a.metrics.angularVariance, b.metrics.angularVariance)
    update('referenceDistanceAngstrom', a.metrics.referenceDistance!, b.metrics.referenceDistance!)
  }
  for (const key of Object.keys(differences) as (keyof typeof differences)[]) {
    if (differences[key] > PERIODIC_TOLERANCES[key]) {
      return `Periodic invariance failed for ${key}: ${differences[key]} exceeds ${PERIODIC_TOLERANCES[key]}.`
    }
  }
  return {
    status: 'verified',
    supercells: ['1×1×1', '2×2×2'],
    maximumAbsoluteDifferences: differences,
  }
}

export function decideOverallOutcome(
  metrics: readonly MetricOutcome[],
  validationPassed: true,
): 'supported' | 'not supported'
export function decideOverallOutcome(
  metrics: readonly MetricOutcome[],
  validationPassed: boolean,
): OverallStatus
export function decideOverallOutcome(
  metrics: readonly MetricOutcome[],
  validationPassed: boolean,
): OverallStatus {
  if (!validationPassed) return 'not evaluable'
  const byId = Object.fromEntries(metrics.map((metric) => [metric.id, metric.status]))
  return byId.bondLengthDistortion === 'not supported' &&
    byId.quadraticElongation === 'supported' &&
    byId.angularVariance === 'supported'
    ? 'supported'
    : 'not supported'
}

function metricResults(samples: SiOSample[]): MetricResult[] {
  return SIO_METRIC_DEFINITIONS.map((definition) => {
    const categories = [4, 2, 0] as const
    const separations = categories.slice(0, -1).map((from, index) => {
      const to = categories[index + 1]
      const moreBridged = samples.filter((sample) => sample.bridgingCount === from)
      const lessBridged = samples.filter((sample) => sample.bridgingCount === to)
      const separated = moreBridged.length > 0 && lessBridged.length > 0 &&
        Math.max(...moreBridged.map((sample) => sample.metrics[definition.id]!)) <
          Math.min(...lessBridged.map((sample) => sample.metrics[definition.id]!))
      return { from, to, separated }
    })
    return {
      ...definition,
      status: separations.every((separation) => separation.separated) ? 'supported' : 'not supported',
      values: samples.map((sample) => ({ id: sample.id, value: sample.metrics[definition.id]! })),
      separations,
    }
  })
}

export function evaluateSiOConnectivityDistortion(
  records: MineralRecord[],
): SiOConnectivityDistortionResult {
  const validationFailure = validateRecords(records)
  if (validationFailure) return notEvaluable(validationFailure)
  const primary = sampleObservations(records, [1, 1, 1])
  if ('reason' in primary) return notEvaluable(primary.reason)
  const expanded = sampleObservations(records, [2, 2, 2])
  if ('reason' in expanded) return notEvaluable(`2×2×2 validation: ${expanded.reason}`)
  const periodicInvariance = periodicComparison(primary.samples, expanded.samples)
  if (typeof periodicInvariance === 'string') return notEvaluable(periodicInvariance)
  const metrics = metricResults(primary.samples)
  const overall = decideOverallOutcome(metrics, true)
  return {
    status: 'evaluable',
    samples: primary.samples,
    metrics,
    overall,
    conclusion: overall === 'supported'
      ? 'Supported within this frozen four-structure sample: λ and σ² strictly separate the ' +
        '4-, 2- and 0-bridging categories, while Δ does not. This is descriptive, not causal.'
      : 'Not supported within this frozen four-structure sample: the valid observations do not ' +
        'meet the registered λ-and-σ²-supported, Δ-not-supported decision rule. No causal claim is made.',
    bondCriterion: BOND_CRITERION,
    bondCutoffAngstrom: bondCutoff('Si', 'O'),
    periodicInvariance,
  }
}
