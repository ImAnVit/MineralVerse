import type { MineralRecord } from '../types/mineral'
import { angleAt, bondCutoff, type Vec3 } from './crystal'
import { parseCif } from './cif'
import { BOND_CRITERION, coordinationShells, type CoordinationShell } from './environment'
import { polyhedralDistortion, type PolyhedralMetrics } from './polyhedral'
import { sha256Hex } from './provenance'
import { silicateTetrahedra, type SilicateBond } from './silicate'

export const BERYL_BE_SI_QUESTION =
  'How do BeO4 and SiO4 tetrahedra in beryl differ in radial and angular distortion, ' +
  'and do Baur Δ, quadratic elongation λ and angle variance σ² agree on their relative distortion?'

export const BERYL_BE_SI_REGISTRATION = Object.freeze({
  id: 'beryl',
  name: 'Beryl',
  formula: 'Be3Al2Si6O18',
  codId: '9001018',
  amcsdId: '0001040',
  fileName: 'beryl.cif',
  sha256: 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c',
})

export type CationElement = 'Be' | 'Si'
export type PolyhedronId = 'BeO4' | 'SiO4'
export type MetricId = 'bondLengthDistortion' | 'quadraticElongation' | 'angularVariance'

export const BERYL_BE_SI_METRICS: readonly {
  id: MetricId
  label: string
  symbol: string
  unit: string
  decimals: number
  dimension: 'radial' | 'quadratic' | 'angular'
}[] = Object.freeze([
  { id: 'bondLengthDistortion', label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 6, dimension: 'radial' },
  { id: 'quadraticElongation', label: 'Quadratic elongation λ', symbol: 'λ', unit: 'dimensionless', decimals: 9, dimension: 'quadratic' },
  { id: 'angularVariance', label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 6, dimension: 'angular' },
])

export const BERYL_BE_SI_LIMITATIONS: readonly string[] = Object.freeze([
  'Only two tetrahedra from one crystallographic determination are compared; symmetry-expanded copies are not independent observations.',
  'The central elements and chemical bonding environments differ, so radial and angular differences are descriptive rather than causal.',
  'No coordinate uncertainty propagation or statistical significance test is performed.',
  'Metric disagreement does not establish that one metric is universally superior.',
  'No composite score, correlation, regression or general beryl distortion law is claimed.',
])

export interface BondObservation {
  ligandSiteIndex: number
  label: string
  element: 'O'
  length: number
  bridging: boolean | null
  relativeOffset: Vec3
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

export interface BerylTetrahedronSample {
  element: CationElement
  polyhedron: PolyhedronId
  siteIndex: number
  siteLabel: string
  multiplicity: number
  coordination: 4
  oxygenSiteIndices: number[]
  bonds: BondObservation[]
  angles: AngleObservation[]
  bondStatistics: NumericStatistics
  angleStatistics: NumericStatistics
  metrics: PolyhedralMetrics
}

export interface MetricComparison {
  id: MetricId
  label: string
  symbol: string
  unit: string
  decimals: number
  dimension: 'radial' | 'quadratic' | 'angular'
  beValue: number
  siValue: number
  differenceBeMinusSi: number
  moreDistorted: PolyhedronId | 'equal'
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

export type BerylBeSiDistortionResult =
  | {
      status: 'evaluable'
      registration: typeof BERYL_BE_SI_REGISTRATION
      hashVerified: true
      samples: [BerylTetrahedronSample, BerylTetrahedronSample]
      metrics: MetricComparison[]
      metricOrderings: (PolyhedronId | 'equal')[]
      metricsDisagree: boolean
      overall: 'disagreement' | 'agreement'
      interpretation: string
      bondCriterion: string
      bondCutoffs: { beO: number; siO: number }
      periodicInvariance: PeriodicInvariance
    }
  | {
      status: 'not-evaluable'
      reason: string
      overall: 'not evaluable'
      interpretation: string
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
  [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
]

function notEvaluable(reason: string): BerylBeSiDistortionResult {
  return {
    status: 'not-evaluable',
    reason,
    overall: 'not evaluable',
    interpretation: `Not evaluable: ${reason} No BeO4–SiO4 distortion comparison is reported.`,
  }
}

function statistics(values: number[]): NumericStatistics {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { mean, min, max, range: max - min }
}

async function validateRecord(records: MineralRecord[]): Promise<MineralRecord | string> {
  if (records.length !== 1) return 'The frozen sample requires exactly one bundled beryl record.'
  const record = records[0]
  const registration = BERYL_BE_SI_REGISTRATION
  if (record.id !== registration.id || record.name !== registration.name || record.formula !== registration.formula) {
    return `The registered ${registration.id} record identity is missing or altered.`
  }
  if (!record.bundled) return `${registration.id} is not a bundled record.`
  const provenance = record.structure.provenance
  if (provenance.sourceId !== registration.codId) {
    return `${registration.id} must use COD ${registration.codId}; found ${provenance.sourceId ?? 'no source ID'}.`
  }
  if (!provenance.source.includes(`AMCSD ${registration.amcsdId}`)) {
    return `${registration.id} must identify AMCSD ${registration.amcsdId}.`
  }
  if (provenance.fileName !== registration.fileName) {
    return `${registration.id} must use the bundled ${registration.fileName} source.`
  }
  if (provenance.sha256 !== registration.sha256) return `${registration.id} does not match its frozen provenance hash.`
  const actualHash = await sha256Hex(record.structure.rawCif)
  if (actualHash !== registration.sha256) {
    return `${registration.id} raw CIF hash ${actualHash} does not match the frozen hash ${registration.sha256}.`
  }
  const parsed = parseCif(record.structure.rawCif, 'Frozen P1.29 beryl CIF')
  if (!parsed.structure) {
    return `The verified beryl CIF could not be reparsed: ${parsed.report.errors.join('; ')}`
  }
  const structure = { ...parsed.structure, provenance: record.structure.provenance }
  for (const element of ['Be', 'Si'] as const) {
    const count = structure.sites.filter((site) => site.element === element).length
    if (count !== 1) return `${registration.id} must contain exactly one crystallographic ${element} site (${count} found).`
  }
  return { ...record, structure }
}

function normalizedRelativeOffset(ligand: CoordinationShell['ligands'][number], centre: Vec3): Vec3 {
  return ligand.cart.map((value, axis) => Math.round((value - centre[axis]) * 1e9) / 1e9) as Vec3
}

function matchSilicateBonds(
  shell: CoordinationShell,
  bonds: SilicateBond[],
): { observations: BondObservation[]; ligands: CoordinationShell['ligands'] } | string {
  const remaining = [...shell.ligands]
  const observations: BondObservation[] = []
  const orderedLigands: CoordinationShell['ligands'] = []
  for (const bond of [...bonds].sort((a, b) =>
    a.ligandSiteIndex - b.ligandSiteIndex || a.length - b.length,
  )) {
    let best = -1
    let difference = Infinity
    for (let index = 0; index < remaining.length; index++) {
      const ligand = remaining[index]
      if (ligand.siteIndex !== bond.ligandSiteIndex || ligand.element !== 'O') continue
      const candidate = Math.abs(ligand.distance - bond.length)
      if (candidate < difference) {
        best = index
        difference = candidate
      }
    }
    if (best < 0 || difference > PERIODIC_TOLERANCES.bondLengthAngstrom) {
      return 'Si–O bond observations disagree between the silicate and coordination-shell engines.'
    }
    const ligand = remaining.splice(best, 1)[0]
    orderedLigands.push(ligand)
    observations.push({
      ligandSiteIndex: ligand.siteIndex,
      label: bond.ligandLabel,
      element: 'O',
      length: ligand.distance,
      bridging: bond.siBridging,
      relativeOffset: normalizedRelativeOffset(ligand, shell.centre),
    })
  }
  if (remaining.length !== 0) return 'The Si coordination shell contains unmatched oxygen ligands.'
  return { observations, ligands: orderedLigands }
}

function observeTetrahedron(
  record: MineralRecord,
  element: CationElement,
  supercell: [number, number, number],
): BerylTetrahedronSample | string {
  const structure = record.structure
  const shells = coordinationShells(structure, supercell)
  const matching = shells.filter((shell) => shell.element === element)
  if (matching.length !== 1) return `Expected exactly one ${element} coordination shell; found ${matching.length}.`
  const originalShell = matching[0]
  if (originalShell.ligands.length !== 4 || originalShell.ligands.some((ligand) => ligand.element !== 'O')) {
    return `${element} does not have exactly four oxygen ligands (${originalShell.ligands.length} found).`
  }
  let bonds: BondObservation[]
  let orderedLigands: CoordinationShell['ligands']
  if (element === 'Si') {
    const silicate = silicateTetrahedra(structure, supercell)
    const tetrahedron = silicate.tetrahedra.find((candidate) => candidate.siteIndex === originalShell.siteIndex)
    if (!tetrahedron || tetrahedron.coordination !== 4 || tetrahedron.bonds.length !== 4) {
      return 'Si does not form exactly one supported SiO4 tetrahedron with four oxygen ligands.'
    }
    const matched = matchSilicateBonds(originalShell, tetrahedron.bonds)
    if (typeof matched === 'string') return matched
    bonds = matched.observations
    orderedLigands = matched.ligands
  } else {
    orderedLigands = [...originalShell.ligands].sort((a, b) =>
      a.siteIndex - b.siteIndex || a.distance - b.distance,
    )
    bonds = orderedLigands.map((ligand) => ({
      ligandSiteIndex: ligand.siteIndex,
      label: structure.sites[ligand.siteIndex]?.label ?? 'O',
      element: 'O',
      length: ligand.distance,
      bridging: null,
      relativeOffset: normalizedRelativeOffset(ligand, originalShell.centre),
    }))
  }
  return finishSample(record, element, { ...originalShell, ligands: orderedLigands }, bonds)
}

function finishSample(
  record: MineralRecord,
  element: CationElement,
  shell: CoordinationShell,
  bonds: BondObservation[],
): BerylTetrahedronSample | string {
  const distortion = polyhedralDistortion(shell)
  if (!distortion.supported) return `${element} tetrahedron is unsupported: ${distortion.reason}.`
  const metrics = distortion.metrics
  if (
    metrics.kind !== 'tetrahedral' || metrics.coordination !== 4 || metrics.angleCount !== 6 ||
    metrics.quadraticElongation === null || metrics.referenceDistance === null ||
    !metrics.ligandCounts.some((ligand) => ligand.element === 'O' && ligand.count === 4)
  ) {
    return `${element} does not report a supported four-oxygen tetrahedron with six angles.`
  }
  const angles = ANGLE_PAIRS.map(([firstLigand, secondLigand]) => ({
    firstLigand,
    secondLigand,
    firstLabel: bonds[firstLigand].label,
    secondLabel: bonds[secondLigand].label,
    degrees: angleAt(shell.centre, shell.ligands[firstLigand].cart, shell.ligands[secondLigand].cart),
  }))
  const lengths = bonds.map((bond) => bond.length)
  const angleValues = angles.map((angle) => angle.degrees)
  const numericValues = [
    ...lengths, ...angleValues, ...Object.values(metrics).filter((value): value is number => typeof value === 'number'),
  ]
  if (numericValues.some((value) => !Number.isFinite(value)) || lengths.some((value) => value < 0.4)) {
    return `${element} produced a missing, non-finite or invalid geometric observation.`
  }
  return {
    element,
    polyhedron: element === 'Be' ? 'BeO4' : 'SiO4',
    siteIndex: shell.siteIndex,
    siteLabel: shell.label,
    multiplicity: shell.multiplicity,
    coordination: 4,
    oxygenSiteIndices: [...new Set(bonds.map((bond) => bond.ligandSiteIndex))].sort((a, b) => a - b),
    bonds,
    angles,
    bondStatistics: statistics(lengths),
    angleStatistics: statistics(angleValues),
    metrics,
  }
}

function observations(record: MineralRecord, supercell: [number, number, number]):
  { samples: [BerylTetrahedronSample, BerylTetrahedronSample] } | { reason: string } {
  const be = observeTetrahedron(record, 'Be', supercell)
  if (typeof be === 'string') return { reason: be }
  const si = observeTetrahedron(record, 'Si', supercell)
  if (typeof si === 'string') return { reason: si }
  return { samples: [be, si] }
}

function bondIdentity(bond: BondObservation): string {
  return JSON.stringify([
    bond.ligandSiteIndex, bond.label, bond.element, bond.bridging, bond.relativeOffset,
  ])
}

function canonicalSample(sample: BerylTetrahedronSample) {
  const bonds = sample.bonds.map((bond) => ({
    identity: bondIdentity(bond), length: bond.length,
  })).sort((a, b) => a.identity.localeCompare(b.identity) || a.length - b.length)
  const endpoint = (ligand: number) => bondIdentity(sample.bonds[ligand])
  const angles = sample.angles.map((angle) => ({
    identity: JSON.stringify([endpoint(angle.firstLigand), endpoint(angle.secondLigand)].sort()),
    degrees: angle.degrees,
  })).sort((a, b) => a.identity.localeCompare(b.identity) || a.degrees - b.degrees)
  return { bonds, angles }
}

function periodicComparison(
  first: [BerylTetrahedronSample, BerylTetrahedronSample],
  second: [BerylTetrahedronSample, BerylTetrahedronSample],
): PeriodicInvariance | string {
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
  for (let index = 0; index < first.length; index++) {
    const a = first[index]
    const b = second[index]
    if (
      a.element !== b.element || a.siteIndex !== b.siteIndex || a.siteLabel !== b.siteLabel ||
      a.multiplicity !== b.multiplicity || JSON.stringify(a.oxygenSiteIndices) !== JSON.stringify(b.oxygenSiteIndices) ||
      a.bonds.length !== 4 || b.bonds.length !== 4 || a.angles.length !== 6 || b.angles.length !== 6
    ) return `Periodic expansion changed ${a.element} site identity or observation counts.`
    const canonicalA = canonicalSample(a)
    const canonicalB = canonicalSample(b)
    for (let bond = 0; bond < 4; bond++) {
      if (canonicalA.bonds[bond].identity !== canonicalB.bonds[bond].identity) {
        return `Periodic expansion changed a ${a.element}–O bond identity.`
      }
      update('bondLengthAngstrom', canonicalA.bonds[bond].length, canonicalB.bonds[bond].length)
    }
    for (let angle = 0; angle < 6; angle++) {
      if (canonicalA.angles[angle].identity !== canonicalB.angles[angle].identity) {
        return `Periodic expansion changed an O–${a.element}–O angle identity.`
      }
      update('angleDegrees', canonicalA.angles[angle].degrees, canonicalB.angles[angle].degrees)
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
  return { status: 'verified', supercells: ['1×1×1', '2×2×2'], maximumAbsoluteDifferences: differences }
}

function compareMetrics(samples: [BerylTetrahedronSample, BerylTetrahedronSample]): MetricComparison[] {
  return BERYL_BE_SI_METRICS.map((definition) => {
    const beValue = samples[0].metrics[definition.id]!
    const siValue = samples[1].metrics[definition.id]!
    return {
      ...definition,
      beValue,
      siValue,
      differenceBeMinusSi: beValue - siValue,
      moreDistorted: beValue === siValue ? 'equal' : beValue > siValue ? 'BeO4' : 'SiO4',
    }
  })
}

function interpretation(metrics: MetricComparison[], orderings: (PolyhedronId | 'equal')[]): string {
  const byId = Object.fromEntries(metrics.map((metric) => [metric.id, metric]))
  const radial = byId.bondLengthDistortion.moreDistorted
  const elongation = byId.quadraticElongation.moreDistorted
  const angular = byId.angularVariance.moreDistorted
  const describe = (value: PolyhedronId | 'equal') => value === 'equal' ? 'neither tetrahedron' : value
  const disagreement = new Set(orderings).size > 1
  return `Baur Δ identifies ${describe(radial)} as more radially distorted; quadratic elongation λ ` +
    `identifies ${describe(elongation)} as more elongated; and angle variance σ² identifies ` +
    `${describe(angular)} as more angularly distorted. ${disagreement
      ? 'The metrics disagree on relative distortion: radial bond-length dispersion and angular/quadratic geometry need not rank the two tetrahedra identically.'
      : 'The metrics agree on the relative ordering for this pair.'} This is a descriptive result, not a causal explanation.`
}

export async function evaluateBerylBeSiDistortion(
  records: MineralRecord[],
): Promise<BerylBeSiDistortionResult> {
  const validated = await validateRecord(records)
  if (typeof validated === 'string') return notEvaluable(validated)
  const primary = observations(validated, [1, 1, 1])
  if ('reason' in primary) return notEvaluable(primary.reason)
  const expanded = observations(validated, [2, 2, 2])
  if ('reason' in expanded) return notEvaluable(`2×2×2 validation: ${expanded.reason}`)
  const periodicInvariance = periodicComparison(primary.samples, expanded.samples)
  if (typeof periodicInvariance === 'string') return notEvaluable(periodicInvariance)
  const metrics = compareMetrics(primary.samples)
  const metricOrderings = metrics.map((metric) => metric.moreDistorted)
  const metricsDisagree = new Set(metricOrderings).size > 1
  return {
    status: 'evaluable',
    registration: BERYL_BE_SI_REGISTRATION,
    hashVerified: true,
    samples: primary.samples,
    metrics,
    metricOrderings,
    metricsDisagree,
    overall: metricsDisagree ? 'disagreement' : 'agreement',
    interpretation: interpretation(metrics, metricOrderings),
    bondCriterion: BOND_CRITERION,
    bondCutoffs: { beO: bondCutoff('Be', 'O'), siO: bondCutoff('Si', 'O') },
    periodicInvariance,
  }
}
