import type { MineralRecord, StructureData } from '../types/mineral'
import { angleAt, bondCutoff, type Vec3 } from './crystal'
import { parseCif } from './cif'
import { BOND_CRITERION, coordinationShells, type CoordinationShell } from './environment'
import { polyhedralDistortion, type PolyhedralMetrics } from './polyhedral'
import { sha256Hex } from './provenance'

export const BERYL_GROSSULAR_ALO6_QUESTION =
  'How do the beryl and grossular AlO6 sites compare in Baur distortion Δ, quadratic elongation λ and angular variance σ²?'

export type Alo6SourceId = 'beryl' | 'grossular'
export type AlMetricId = 'angularVariance' | 'bondLengthDistortion' | 'quadraticElongation'
export type AlMetricOrdering = 'beryl' | 'grossular' | 'tie' | 'not-evaluable'
export type Alo6Conclusion = 'descriptive-contrast' | 'numerical-tie' | 'mixed-outcome' | 'not-evaluable'

export interface Alo6Registration {
  id: Alo6SourceId
  name: string
  formula: string
  codId: string
  amcsdId: string
  fileName: string
  sha256: string
  temperature: string
  pressure: string
  conditionNote: string
}

export const BERYL_GROSSULAR_ALO6_REGISTRATION: readonly Alo6Registration[] = Object.freeze(([
  {
    id: 'beryl', name: 'Beryl', formula: 'Be3Al2Si6O18', codId: '9001018', amcsdId: '0001040',
    fileName: 'beryl.cif', sha256: 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c',
    temperature: 'Not reported', pressure: '100 kPa',
    conditionNote: 'Temperature and specimen origin are not established by the bundled record.',
  },
  {
    id: 'grossular', name: 'Grossular', formula: 'Ca3Al2Si3O12', codId: '9000439', amcsdId: '0000450',
    fileName: 'grossular.cif', sha256: '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8',
    temperature: '298.15 K', pressure: 'Not reported',
    conditionNote: 'Near-end-member composition includes minor Mg/Ti substitution; pressure and specimen origin are not established.',
  },
] as const satisfies readonly Alo6Registration[]).map((item) => Object.freeze(item)))

export interface RegisteredAlMetricDefinition {
  id: AlMetricId
  label: string
  symbol: string
  unit: string
  decimals: number
  role: 'primary' | 'secondary'
  tolerance: number
}

export const BERYL_GROSSULAR_ALO6_METRICS: readonly RegisteredAlMetricDefinition[] = Object.freeze(([
  { id: 'angularVariance', label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 6, role: 'primary', tolerance: 1e-8 },
  { id: 'bondLengthDistortion', label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 6, role: 'secondary', tolerance: 1e-8 },
  { id: 'quadraticElongation', label: 'Quadratic elongation λ', symbol: 'λ', unit: 'dimensionless', decimals: 9, role: 'secondary', tolerance: 1e-10 },
] as const satisfies readonly RegisteredAlMetricDefinition[]).map((item) => Object.freeze(item)))

export const BERYL_GROSSULAR_ALO6_TOLERANCES = Object.freeze({
  angularVariance: 1e-8,
  bondLengthDistortion: 1e-8,
  quadraticElongation: 1e-10,
})

export const BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES = Object.freeze({
  bondLengthAngstrom: 1e-9,
  angleDegrees: 1e-8,
  bondStatisticsAngstrom: 1e-9,
  angleStatisticsDegrees: 1e-8,
  shellVolumeAngstromCubed: 1e-9,
  referenceDistanceAngstrom: 1e-9,
  baurPercent: 1e-8,
  quadraticElongation: 1e-10,
  angleVarianceDegreesSquared: 1e-8,
  contrastAngularVarianceDegreesSquared: 1e-8,
  contrastBaurPercent: 1e-8,
  contrastQuadraticElongation: 1e-10,
})

export const BERYL_GROSSULAR_ALO6_LIMITATIONS = Object.freeze([
  'Exactly one crystallographic Al site is observed per structure. Symmetry-generated copies are not independent observations.',
  'Beryl and grossular differ in composition, lattice, chemical environment and measurement conditions, so this is not a controlled substitution experiment.',
  'Beryl temperature is unreported, grossular pressure is unreported, and specimen origins are not established by the bundled records.',
  'Coordinate covariance is unavailable; no uncertainty propagation, statistical significance test or uncertainty-aware ranking is supported.',
  'Numerical tolerances are reproducibility thresholds, not scientific uncertainties.',
  'Differences are descriptive point-estimate contrasts; no causal inference, universal law or composite score is claimed.',
])

export interface Alo6BondObservation {
  ligandSiteIndex: number
  label: string
  element: 'O'
  length: number
  relativeOffset: Vec3
}

export interface Alo6AngleObservation {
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

export interface Alo6ValidationCheck {
  id: 'hash' | 'parse' | 'al-site' | 'al-coordination' | 'octahedral-topology' | 'cis-angle-count' | 'finite-geometry'
  label: string
  passed: boolean
  detail: string
}

export interface PeriodicComparison {
  status: 'verified' | 'failed'
  supercells: ['1×1×1', '2×2×2']
  maximumAbsoluteDifferences: Record<string, number>
}

export interface Alo6Sample extends Alo6Registration {
  hashVerified: true
  element: 'Al'
  polyhedron: 'AlO6'
  siteIndex: number
  siteLabel: string
  multiplicity: number
  coordination: 6
  oxygenSiteIndices: number[]
  bonds: Alo6BondObservation[]
  transPairs: [number, number][]
  angles: Alo6AngleObservation[]
  shellVolume: number
  bondStatistics: NumericStatistics
  angleStatistics: NumericStatistics
  metrics: PolyhedralMetrics
  validation: { status: 'pass'; checks: Alo6ValidationCheck[] }
  periodicInvariance: PeriodicComparison
}

export interface AlMetricContrast extends RegisteredAlMetricDefinition {
  berylValue: number
  grossularValue: number
  difference: number
  ordering: AlMetricOrdering
  withinTolerance: boolean
}

interface UnavailableResult {
  status: 'not-evaluable'
  question: string
  reason: string
  conclusion: 'not-evaluable'
  interpretation: string
  samples: []
  metrics: []
}

export interface EvaluableAlo6Result {
  status: 'evaluable'
  question: string
  samples: [Alo6Sample, Alo6Sample]
  metrics: AlMetricContrast[]
  metricOrderings: AlMetricOrdering[]
  conclusion: Exclude<Alo6Conclusion, 'not-evaluable'>
  interpretation: string
  bondCriterion: string
  alOCutoff: number
  periodicInvariance: PeriodicComparison
  limitations: readonly string[]
}

export type BerylGrossularAlo6Result = EvaluableAlo6Result | UnavailableResult

type Pair = [number, number]
type Triangle = [number, number, number]

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: Vec3): number => Math.hypot(...a)
const AL_O_CUTOFF = bondCutoff('Al', 'O')

function unavailable(reason: string): UnavailableResult {
  return {
    status: 'not-evaluable', question: BERYL_GROSSULAR_ALO6_QUESTION, reason,
    conclusion: 'not-evaluable', interpretation: `Not evaluable: ${reason}`, samples: [], metrics: [],
  }
}

export function classifyAlMetricContrast(id: AlMetricId, berylValue: number, grossularValue: number): AlMetricContrast {
  const definition = BERYL_GROSSULAR_ALO6_METRICS.find((metric) => metric.id === id)!
  const difference = grossularValue - berylValue
  if (![berylValue, grossularValue, difference].every(Number.isFinite)) {
    return { ...definition, berylValue, grossularValue, difference, ordering: 'not-evaluable', withinTolerance: false }
  }
  const withinTolerance = Math.abs(difference) <= definition.tolerance
  return {
    ...definition, berylValue, grossularValue, difference, withinTolerance,
    ordering: withinTolerance ? 'tie' : difference > 0 ? 'grossular' : 'beryl',
  }
}

export function classifyOverallContrast(metrics: readonly AlMetricContrast[]): Alo6Conclusion {
  if (metrics.length !== 3 || metrics.some((metric) => metric.ordering === 'not-evaluable')) return 'not-evaluable'
  if (metrics.every((metric) => metric.ordering === 'tie')) return 'numerical-tie'
  const nonTies = new Set(metrics.filter((metric) => metric.ordering !== 'tie').map((metric) => metric.ordering))
  return nonTies.size > 1 ? 'mixed-outcome' : 'descriptive-contrast'
}

function perfectMatchings(items: number[]): Pair[][] {
  if (items.length === 0) return [[]]
  const [first, ...rest] = items
  const output: Pair[][] = []
  rest.forEach((other, index) => {
    const remaining = rest.filter((_, position) => position !== index)
    for (const tail of perfectMatchings(remaining)) output.push([[first, other], ...tail])
  })
  return output
}

function transversals(matching: Pair[]): Triangle[] {
  return Array.from({ length: 8 }, (_, mask): Triangle => [
    matching[0][mask & 1], matching[1][(mask >> 1) & 1], matching[2][(mask >> 2) & 1],
  ])
}

function uniqueOctahedralTopology(shell: CoordinationShell): { transPairs: Pair[]; volume: number } | null {
  const points = shell.ligands.map((ligand) => ligand.cart)
  const scale = Math.max(...points.flatMap((point, index) => points.slice(index + 1).map((other) => norm(sub(point, other)))))
  const tolerance = 1e-6 * Math.max(scale, 1)
  const centroid = points.reduce<Vec3>((sum, point) => [
    sum[0] + point[0], sum[1] + point[1], sum[2] + point[2],
  ], [0, 0, 0]).map((value) => value / 6) as Vec3
  const candidates: { transPairs: Pair[]; volume: number }[] = []
  for (const matching of perfectMatchings([0, 1, 2, 3, 4, 5])) {
    const faces = transversals(matching)
    let valid = true
    for (const [i, j, k] of faces) {
      const normal = cross(sub(points[j], points[i]), sub(points[k], points[i]))
      const length = norm(normal)
      if (length <= tolerance * tolerance) { valid = false; break }
      const others = [0, 1, 2, 3, 4, 5].filter((index) => ![i, j, k].includes(index))
      const sides = others.map((index) => dot(sub(points[index], points[i]), normal))
      const centreSide = dot(sub(shell.centre, points[i]), normal)
      const positive = sides.every((side) => side > tolerance * length)
      const negative = sides.every((side) => side < -tolerance * length)
      if ((!positive && !negative) || Math.abs(centreSide) <= tolerance * length || Math.sign(centreSide) !== (positive ? 1 : -1)) {
        valid = false
        break
      }
    }
    if (valid) {
      const volume = faces.reduce((sum, [i, j, k]) => sum + Math.abs(dot(
        sub(points[i], centroid), cross(sub(points[j], centroid), sub(points[k], centroid)),
      )) / 6, 0)
      if (volume > tolerance * scale * scale) candidates.push({ transPairs: matching, volume })
    }
  }
  return candidates.length === 1 ? candidates[0] : null
}

function statistics(values: number[]): NumericStatistics {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  const min = Math.min(...values)
  const max = Math.max(...values)
  return { mean, min, max, range: max - min }
}

function metricValue(metrics: PolyhedralMetrics, id: AlMetricId): number {
  if (id === 'quadraticElongation') {
    if (metrics.quadraticElongation === null) throw new Error('Quadratic elongation is unavailable.')
    return metrics.quadraticElongation
  }
  return metrics[id]
}

function normalizedOffset(ligand: CoordinationShell['ligands'][number], shell: CoordinationShell): Vec3 {
  return ligand.cart.map((value, axis) => Math.round((value - shell.centre[axis]) * 1e9) / 1e9) as Vec3
}

function observeStructure(structure: StructureData, supercell: [number, number, number]) {
  const alSites = structure.sites.filter((site) => site.element === 'Al')
  if (alSites.length !== 1 || alSites[0].label !== 'Al') throw new Error('Expected exactly one crystallographic Al site labelled Al.')
  const siteIndex = structure.sites.findIndex((site) => site.element === 'Al')
  const site = alSites[0]
  const shells = coordinationShells(structure, supercell).filter((shell) => shell.element === 'Al' && shell.siteIndex === siteIndex)
  if (shells.length !== 1) throw new Error(`Expected one Al coordination shell; found ${shells.length}.`)
  const shell = shells[0]
  if (shell.ligands.length !== 6 || shell.ligands.some((ligand) => ligand.element !== 'O')) {
    throw new Error(`${site.label} does not have exactly six oxygen ligands.`)
  }
  if (shell.ligands.some((ligand) => !Number.isFinite(ligand.distance) || ligand.distance < 0.4 || ligand.distance > AL_O_CUTOFF + 1e-9)) {
    throw new Error(`Al–O contacts must be finite and within 0.4–${AL_O_CUTOFF} Å cutoff.`)
  }
  const distortion = polyhedralDistortion(shell)
  if (!distortion.supported || distortion.metrics.kind !== 'octahedral') throw new Error(`${site.label}: ${distortion.supported ? 'wrong polyhedral kind' : distortion.reason}.`)
  const topology = uniqueOctahedralTopology(shell)
  const metrics = distortion.metrics
  if (!topology || metrics.coordination !== 6 || metrics.angleCount !== 12 || metrics.quadraticElongation === null || metrics.referenceDistance === null) {
    throw new Error(`${site.label} does not form a unique octahedral topology with twelve cis angles.`)
  }
  const bonds = shell.ligands.map((ligand) => ({
    ligandSiteIndex: ligand.siteIndex, label: structure.sites[ligand.siteIndex]?.label ?? 'O',
    element: 'O' as const, length: ligand.distance, relativeOffset: normalizedOffset(ligand, shell),
  }))
  const opposites = new Set(topology.transPairs.map(([first, second]) => `${Math.min(first, second)}:${Math.max(first, second)}`))
  const angles: Alo6AngleObservation[] = []
  for (let first = 0; first < 6; first++) {
    for (let second = first + 1; second < 6; second++) {
      if (opposites.has(`${first}:${second}`)) continue
      angles.push({
        firstLigand: first, secondLigand: second,
        firstLabel: bonds[first].label, secondLabel: bonds[second].label,
        degrees: angleAt(shell.centre, shell.ligands[first].cart, shell.ligands[second].cart),
      })
    }
  }
  const numericValues = [topology.volume, metrics.referenceDistance, ...bonds.map((bond) => bond.length), ...angles.map((angle) => angle.degrees),
    metrics.bondLengthDistortion, metrics.quadraticElongation, metrics.angularVariance]
  if (angles.length !== 12 || numericValues.some((value) => !Number.isFinite(value))) throw new Error(`${site.label} produced invalid finite geometry or cis-angle count.`)
  return {
    element: 'Al' as const, polyhedron: 'AlO6' as const, siteIndex, siteLabel: site.label,
    multiplicity: site.multiplicity, coordination: 6 as const,
    oxygenSiteIndices: [...new Set(bonds.map((bond) => bond.ligandSiteIndex))].sort((a, b) => a - b),
    bonds, transPairs: topology.transPairs, angles, shellVolume: topology.volume,
    bondStatistics: statistics(bonds.map((bond) => bond.length)),
    angleStatistics: statistics(angles.map((angle) => angle.degrees)), metrics,
  }
}

function bondIdentity(bond: Alo6BondObservation) {
  return JSON.stringify([bond.ligandSiteIndex, bond.label, bond.element, bond.relativeOffset.map((value) => Math.round(value * 1e9) / 1e9)])
}

function canonicalObservations(sample: ReturnType<typeof observeStructure>) {
  const bonds = sample.bonds.map((bond) => ({ identity: bondIdentity(bond), length: bond.length }))
    .sort((a, b) => a.identity.localeCompare(b.identity) || a.length - b.length)
  const endpoint = (index: number) => bondIdentity(sample.bonds[index])
  const angles = sample.angles.map((angle) => ({
    identity: JSON.stringify([endpoint(angle.firstLigand), endpoint(angle.secondLigand)].sort()), degrees: angle.degrees,
  })).sort((a, b) => a.identity.localeCompare(b.identity) || a.degrees - b.degrees)
  const transPairs = sample.transPairs.map(([a, b]) => JSON.stringify([endpoint(a), endpoint(b)].sort())).sort()
  return { bonds, angles, transPairs }
}

function comparePeriodic(first: ReturnType<typeof observeStructure>, second: ReturnType<typeof observeStructure>): PeriodicComparison {
  const maximumAbsoluteDifferences = Object.fromEntries(Object.keys(BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES)
    .filter((key) => !key.startsWith('contrast')).map((key) => [key, 0]))
  const a = canonicalObservations(first)
  const b = canonicalObservations(second)
  if (JSON.stringify(a.transPairs) !== JSON.stringify(b.transPairs)) throw new Error('Periodic trans-pair identity changed.')
  for (let index = 0; index < 6; index++) {
    if (a.bonds[index].identity !== b.bonds[index].identity) throw new Error('Periodic bond identity changed.')
    maximumAbsoluteDifferences.bondLengthAngstrom = Math.max(maximumAbsoluteDifferences.bondLengthAngstrom, Math.abs(a.bonds[index].length - b.bonds[index].length))
  }
  for (let index = 0; index < 12; index++) {
    if (a.angles[index].identity !== b.angles[index].identity) throw new Error('Periodic angle identity changed.')
    maximumAbsoluteDifferences.angleDegrees = Math.max(maximumAbsoluteDifferences.angleDegrees, Math.abs(a.angles[index].degrees - b.angles[index].degrees))
  }
  for (const field of ['mean', 'min', 'max', 'range'] as const) {
    maximumAbsoluteDifferences.bondStatisticsAngstrom = Math.max(maximumAbsoluteDifferences.bondStatisticsAngstrom, Math.abs(first.bondStatistics[field] - second.bondStatistics[field]))
    maximumAbsoluteDifferences.angleStatisticsDegrees = Math.max(maximumAbsoluteDifferences.angleStatisticsDegrees, Math.abs(first.angleStatistics[field] - second.angleStatistics[field]))
  }
  maximumAbsoluteDifferences.shellVolumeAngstromCubed = Math.abs(first.shellVolume - second.shellVolume)
  maximumAbsoluteDifferences.referenceDistanceAngstrom = Math.abs(first.metrics.referenceDistance! - second.metrics.referenceDistance!)
  maximumAbsoluteDifferences.baurPercent = Math.abs(first.metrics.bondLengthDistortion - second.metrics.bondLengthDistortion)
  maximumAbsoluteDifferences.quadraticElongation = Math.abs(first.metrics.quadraticElongation! - second.metrics.quadraticElongation!)
  maximumAbsoluteDifferences.angleVarianceDegreesSquared = Math.abs(first.metrics.angularVariance - second.metrics.angularVariance)
  const passed = Object.entries(maximumAbsoluteDifferences).every(([key, value]) =>
    Number.isFinite(value) && value <= BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES[key as keyof typeof BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES],
  )
  if (!passed) throw new Error('Periodic 1×1×1 versus 2×2×2 geometry exceeds frozen reproducibility tolerances.')
  return { status: 'verified', supercells: ['1×1×1', '2×2×2'], maximumAbsoluteDifferences }
}

export function formatSignedContrast(value: number, decimals: number): string {
  if (value === 0) return '0'
  const fixed = value.toFixed(decimals)
  const rendered = Number(fixed) === 0 ? value.toExponential(4) : fixed
  return `${value > 0 ? '+' : ''}${rendered}`
}

function interpretation(metrics: AlMetricContrast[], conclusion: Exclude<Alo6Conclusion, 'not-evaluable'>) {
  const descriptions = metrics.map((metric) => {
    const value = formatSignedContrast(metric.difference, metric.decimals)
    const ranking = metric.ordering === 'tie' ? 'numerical tie' : `${metric.ordering} is higher`
    return `${metric.label}: grossular − beryl = ${value} ${metric.unit} (${ranking})`
  })
  const labels = { 'descriptive-contrast': 'Descriptive contrast', 'numerical-tie': 'Numerical tie', 'mixed-outcome': 'Mixed outcome' }
  return `${labels[conclusion]}. ${descriptions.join('; ')}. These point estimates are descriptive and do not establish significance, cause or universality.`
}

export async function evaluateBerylGrossularAlo6Contrast(records: MineralRecord[]): Promise<BerylGrossularAlo6Result> {
  const registered = new Set(BERYL_GROSSULAR_ALO6_REGISTRATION.map((source) => source.id))
  if (records.length !== 2 || records.some((record) => !registered.has(record.id as Alo6SourceId))) return unavailable('Exactly the two registered bundled beryl and grossular records are required.')
  if (new Set(records.map((record) => record.id)).size !== 2) return unavailable('The registered beryl and grossular records must not be duplicated.')
  const samples: Alo6Sample[] = []
  const observations: ReturnType<typeof observeStructure>[] = []
  const doubledObservations: ReturnType<typeof observeStructure>[] = []
  for (const registration of BERYL_GROSSULAR_ALO6_REGISTRATION) {
    const record = records.find((item) => item.id === registration.id)
    if (!record?.bundled || record.structure.provenance.fileName !== registration.fileName) return unavailable(`${registration.id} bundled source registration is invalid.`)
    const actualHash = await sha256Hex(record.structure.rawCif)
    if (actualHash !== registration.sha256) return unavailable(`${registration.id} raw CIF hash ${actualHash} does not match the frozen hash ${registration.sha256}.`)
    try {
      const parsed = parseCif(record.structure.rawCif, `Frozen P1.34a ${registration.name} CIF`)
      if (!parsed.structure || parsed.report.errors.length > 0) return unavailable(`${registration.id} frozen CIF failed parsing or symmetry expansion: ${parsed.report.errors.join('; ')}.`)
      const structure = parsed.structure
      if (structure.sites.filter((site) => site.element === 'Al').length !== 1) return unavailable(`${registration.id} must contain exactly one crystallographic Al site.`)
      const observation = observeStructure(structure, [1, 1, 1])
      const doubledObservation = observeStructure(structure, [2, 2, 2])
      observations.push(observation)
      doubledObservations.push(doubledObservation)
      const periodicInvariance = comparePeriodic(observation, doubledObservation)
      const checks: Alo6ValidationCheck[] = [
        { id: 'hash', label: 'Frozen SHA-256 identity', passed: true, detail: registration.sha256 },
        { id: 'parse', label: 'CIF parse and symmetry expansion', passed: true, detail: 'Parsed without errors.' },
        { id: 'al-site', label: 'Single crystallographic Al site', passed: true, detail: `Al site index ${observation.siteIndex}, multiplicity ${observation.multiplicity}.` },
        { id: 'al-coordination', label: 'Oxygen-only CN6', passed: true, detail: `Six Al–O ligands within ${AL_O_CUTOFF} Å cutoff.` },
        { id: 'octahedral-topology', label: 'Unique octahedral topology', passed: true, detail: 'Three opposite pairs; centre enclosed; positive shell volume.' },
        { id: 'cis-angle-count', label: 'Twelve topology-defined cis angles', passed: true, detail: 'Trans pairs excluded by topology, not angle proximity.' },
        { id: 'finite-geometry', label: 'Finite supporting geometry and metrics', passed: true, detail: 'All distances, angles, volume and metrics are finite.' },
      ]
      samples.push({ ...registration, ...observation, hashVerified: true, validation: { status: 'pass', checks }, periodicInvariance })
    } catch (error) {
      return unavailable(`${registration.id}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const [beryl, grossular] = samples as [Alo6Sample, Alo6Sample]
  const metrics = BERYL_GROSSULAR_ALO6_METRICS.map((metric) => classifyAlMetricContrast(metric.id, metricValue(beryl.metrics, metric.id), metricValue(grossular.metrics, metric.id)))
  const conclusion = classifyOverallContrast(metrics)
  if (conclusion === 'not-evaluable') return unavailable('At least one metric contrast is not finite.')
  const aggregateDifferences = Object.fromEntries(Object.keys(BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES).map((key) => [key, 0]))
  for (const sample of samples) {
    for (const [key, value] of Object.entries(sample.periodicInvariance.maximumAbsoluteDifferences)) aggregateDifferences[key] = Math.max(aggregateDifferences[key], value)
  }
  for (const [metric, key] of [['angularVariance', 'contrastAngularVarianceDegreesSquared'], ['bondLengthDistortion', 'contrastBaurPercent'], ['quadraticElongation', 'contrastQuadraticElongation']] as const) {
    const firstContrast = metricValue(observations[1].metrics, metric) - metricValue(observations[0].metrics, metric)
    const secondContrast = metricValue(doubledObservations[1].metrics, metric) - metricValue(doubledObservations[0].metrics, metric)
    aggregateDifferences[key] = Math.abs(firstContrast - secondContrast)
  }
  const periodicStatus = Object.entries(aggregateDifferences).every(([key, value]) =>
    Number.isFinite(value) && value <= BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES[key as keyof typeof BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES],
  ) ? 'verified' : 'failed'
  if (periodicStatus !== 'verified') return unavailable('Periodic grossular-minus-beryl contrasts exceed frozen reproducibility tolerances.')
  return {
    status: 'evaluable', question: BERYL_GROSSULAR_ALO6_QUESTION, samples: [beryl, grossular], metrics,
    metricOrderings: metrics.map((metric) => metric.ordering), conclusion, interpretation: interpretation(metrics, conclusion),
    bondCriterion: BOND_CRITERION, alOCutoff: AL_O_CUTOFF,
    periodicInvariance: { status: periodicStatus, supercells: ['1×1×1', '2×2×2'], maximumAbsoluteDifferences: aggregateDifferences },
    limitations: BERYL_GROSSULAR_ALO6_LIMITATIONS,
  }
}
