import type { MineralRecord } from '../types/mineral'
import { distortionAnalysis, type PolyhedralKind } from './polyhedral'
import { sha256Hex } from './provenance'
import { analyzeSiteSymmetry, type SiteSymmetryClassificationStatus } from './siteSymmetry'

export const SITE_SYMMETRY_DISTORTION_QUESTION =
  'Across the nine frozen MineralVerse structures, do chemically and coordinationally comparable sites with different crystallographic site symmetry exhibit distinguishable polyhedral distortion patterns in Baur distortion Δ, quadratic elongation λ and angular variance σ²?'

export const SITE_SYMMETRY_DISTORTION_REGISTRATION = Object.freeze([
  Object.freeze({ id: 'quartz-alpha', fileName: 'quartz.cif', byteLength: 2354, sha256: '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48' }),
  Object.freeze({ id: 'halite', fileName: 'halite.cif', byteLength: 4632, sha256: '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61' }),
  Object.freeze({ id: 'calcite', fileName: 'calcite.cif', byteLength: 3087, sha256: 'c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112' }),
  Object.freeze({ id: 'beryl', fileName: 'beryl.cif', byteLength: 2561, sha256: 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c' }),
  Object.freeze({ id: 'rutile', fileName: 'rutile.cif', byteLength: 2672, sha256: 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce' }),
  Object.freeze({ id: 'gypsum', fileName: 'gypsum.cif', byteLength: 8924, sha256: '7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b' }),
  Object.freeze({ id: 'pyrite', fileName: 'pyrite.cif', byteLength: 4618, sha256: '218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2' }),
  Object.freeze({ id: 'forsterite', fileName: 'forsterite.cif', byteLength: 2490, sha256: '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd' }),
  Object.freeze({ id: 'grossular', fileName: 'grossular.cif', byteLength: 4037, sha256: '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8' }),
])

export const SITE_SYMMETRY_DISTORTION_ELIGIBILITY = Object.freeze([
  'Use only the nine registered bundled records and verify raw CIF SHA-256 and UTF-8 byte length before analysis.',
  'Join site-symmetry and distortion records by siteIndex within each mineral; label, element and multiplicity must agree.',
  'Admit site-symmetry classifications only when confirmed or rounding-compatible; exclude unresolved, unsupported and invalid-operation results.',
  'Admit only existing supported distortion results with finite Δ and σ²; λ must be finite when non-null.',
  'Treat trigonal-oxyanion λ as not applicable: retain Δ and σ² but exclude that site from λ summaries.',
  'Use one asymmetric site as the observation unit; symmetry-generated copies are not independent observations.',
])

export const SITE_SYMMETRY_DISTORTION_COMPARISON_RULES = Object.freeze([
  'Stratify by existing polyhedral kind, central element and exact sorted ligand-element counts.',
  'Keep Δ, λ and σ² separate; do not form a composite score or significance test.',
  'Report every site count, mineral count, symmetry class, exclusion and metric-specific eligible count.',
  'An adequate stratum has at least three eligible sites, at least two symmetry classes, one ligand element and all three metrics available for every site; mixed-ligand strata remain descriptive.',
  'GO requires at least two adequate strata; CONDITIONAL GO exactly one; NO-GO none when the frozen corpus is otherwise evaluable.',
  'Compare within chemistry-matched strata only; singleton and mixed-ligand strata remain descriptive inventory.',
])

export const SITE_SYMMETRY_DISTORTION_METRICS = Object.freeze([
  Object.freeze({ id: 'delta', symbol: 'Δ', label: 'Baur distortion', unit: '%', definition: '100/n × Σ|lᵢ − l̄|/l̄' }),
  Object.freeze({ id: 'lambda', symbol: 'λ', label: 'Quadratic elongation', unit: 'dimensionless', definition: '(1/n) × Σ(lᵢ/l₀)²; not applicable to the existing trigonal-oxyanion metric' }),
  Object.freeze({ id: 'sigma2', symbol: 'σ²', label: 'Angular variance', unit: 'degree²', definition: 'Existing topology-specific angular variance with denominator m − 1' }),
])

export const SITE_SYMMETRY_DISTORTION_LIMITATIONS = Object.freeze([
  'The curated corpus is small, chemically heterogeneous and confounded by mineral identity, coordination environment and site multiplicity.',
  'Symmetry-generated copies are not independent observations; site counts are not counts of independent specimens or studies.',
  'Only CN4 tetrahedral, CN6 octahedral and CN3 oxyanion-centre environments have existing supported distortion definitions; all other sites are excluded.',
  'The comparison is descriptive and establishes neither causation nor a universal monotonic relationship between site-symmetry order and distortion.',
  'Point-group labels and stabilizer orders come from the existing P1.37 engine; no Wyckoff positions are assigned and symmetry is not inferred from geometry.',
  'Metric values reuse the existing P1.19 engine without changing coordination definitions, bond criteria or distortion formulas.',
  'Missing conditions, coordinate e.s.d.s, covariance and propagated uncertainty prevent statistical uncertainty quantification.',
  'Operational symmetry tolerances and numerical comparisons are reproducibility devices, not scientific uncertainty estimates.',
])

export type SiteSymmetryDistortionVerdict = 'GO' | 'CONDITIONAL GO' | 'NO-GO' | 'NOT EVALUABLE'
export type OrderingConsistency = 'consistent' | 'inconsistent' | 'not-comparable'
type MetricId = 'delta' | 'lambda' | 'sigma2'

export interface SourceCheck {
  id: string
  fileName: string
  expectedSha256: string
  actualSha256: string
  expectedByteLength: number
  actualByteLength: number
  hashVerified: boolean
  byteLengthVerified: boolean
}

export interface SiteReference {
  mineralId: string
  mineralName: string
  siteIndex: number
  siteLabel: string
}

export interface DistortionMetrics {
  delta: number
  lambda: number | null
  sigma2: number
}

export interface SiteSymmetryDistortionObservation {
  mineralId: string
  mineralName: string
  formula: string
  siteIndex: number
  siteLabel: string
  element: string
  multiplicity: number
  symmetry: {
    classification: string | null
    stabilizerOrder: number
    literalStabilizerOrder: number
    status: SiteSymmetryClassificationStatus
    tolerance: number
    multiplicityComparison: string
  }
  coordination: {
    kind: PolyhedralKind
    coordination: number
    ligandCounts: { element: string; count: number }[]
  } | null
  unsupportedCoordination: number | null
  metrics: DistortionMetrics | null
  metricEligibility: Record<MetricId, boolean>
  eligible: boolean
  exclusionReasons: string[]
}

export interface MetricSummary {
  count: number
  min: number | null
  median: number | null
  max: number | null
}

export interface SymmetryClassSummary {
  classification: string
  stabilizerOrder: number
  siteCount: number
  mineralCount: number
  siteRefs: SiteReference[]
  metrics: Record<MetricId, MetricSummary>
}

export interface ComparisonStratum {
  id: string
  label: string
  kind: PolyhedralKind
  centralElement: string
  ligandCounts: { element: string; count: number }[]
  siteCount: number
  mineralCount: number
  symmetryClassCount: number
  symmetryClasses: SymmetryClassSummary[]
  orderingConsistency: OrderingConsistency
  adequate: boolean
}

export interface SameClassComparison {
  stratumId: string
  classification: string
  siteRefs: SiteReference[]
  metrics: Record<MetricId, MetricSummary>
}

interface ResultBase {
  question: string
  verdict: SiteSymmetryDistortionVerdict
  scientificOutcome: 'descriptive-result' | 'conditional-descriptive-result' | 'no-go' | 'not-evaluable'
  valueClass: 'calculated'
  method: string
  eligibility: readonly string[]
  comparisonRules: readonly string[]
  metricDefinitions: typeof SITE_SYMMETRY_DISTORTION_METRICS
  limitations: readonly string[]
  sourceChecks: SourceCheck[]
  observations: SiteSymmetryDistortionObservation[]
  eligibleObservations: SiteSymmetryDistortionObservation[]
  exclusions: SiteSymmetryDistortionObservation[]
  strata: ComparisonStratum[]
  primaryStratumId: string | null
  supportingStratumIds: string[]
  sameClassComparisons: SameClassComparison[]
  findings: string[]
}

export interface EvaluableSiteSymmetryDistortionResult extends ResultBase {
  status: 'evaluable'
  siteCount: number
  eligibleSiteCount: number
  excludedSiteCount: number
  mineralCount: number
}

export interface NotEvaluableSiteSymmetryDistortionResult extends ResultBase {
  status: 'not-evaluable'
  reason: string
}

export type SiteSymmetryDistortionResult =
  | EvaluableSiteSymmetryDistortionResult
  | NotEvaluableSiteSymmetryDistortionResult

const METHOD =
  'Descriptive comparison of the unchanged P1.37 site-symmetry and P1.19 polyhedral-distortion engines. ' +
  'Site records are joined by siteIndex and validated by label, element and multiplicity; no new metric is calculated.'

const ELIGIBLE_SYMMETRY = new Set<SiteSymmetryClassificationStatus>(['confirmed', 'rounding-compatible'])
const METRIC_IDS: MetricId[] = ['delta', 'lambda', 'sigma2']

function emptySummary(): MetricSummary {
  return { count: 0, min: null, median: null, max: null }
}

function metricValue(site: SiteSymmetryDistortionObservation, metric: MetricId): number | null {
  if (!site.metrics || !site.metricEligibility[metric]) return null
  return site.metrics[metric]
}

function summarize(values: number[]): MetricSummary {
  if (values.length === 0) return emptySummary()
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return {
    count: sorted.length,
    min: sorted[0],
    median: sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle],
    max: sorted[sorted.length - 1],
  }
}

function summarizeMetric(sites: SiteSymmetryDistortionObservation[], metric: MetricId): MetricSummary {
  return summarize(sites.map((site) => metricValue(site, metric)).filter((value): value is number => value !== null))
}

function reference(site: SiteSymmetryDistortionObservation): SiteReference {
  return {
    mineralId: site.mineralId,
    mineralName: site.mineralName,
    siteIndex: site.siteIndex,
    siteLabel: site.siteLabel,
  }
}

function chemistryLabel(kind: PolyhedralKind, element: string, ligandCounts: { element: string; count: number }[]): string {
  const ligands = ligandCounts.map((ligand) => `${ligand.element}${ligand.count}`).join('')
  const shape = kind === 'tetrahedral' ? 'tetrahedra' : kind === 'octahedral' ? 'octahedra' : 'trigonal oxyanion centres'
  return `${element}${ligands} ${shape}`
}

function sign(value: number): -1 | 0 | 1 {
  return value === 0 ? 0 : value > 0 ? 1 : -1
}

function orderingConsistency(sites: SiteSymmetryDistortionObservation[]): OrderingConsistency {
  let comparablePairs = 0
  for (let first = 0; first < sites.length; first += 1) {
    for (let second = first + 1; second < sites.length; second += 1) {
      const directions = METRIC_IDS.map((metric) => {
        const a = metricValue(sites[first], metric)
        const b = metricValue(sites[second], metric)
        return a === null || b === null ? 0 : sign(a - b)
      }).filter((direction) => direction !== 0)
      if (directions.length < 2) continue
      comparablePairs += 1
      if (directions.some((direction) => direction !== directions[0])) return 'inconsistent'
    }
  }
  return comparablePairs > 0 ? 'consistent' : 'not-comparable'
}

function buildStrata(sites: SiteSymmetryDistortionObservation[]): ComparisonStratum[] {
  const groups = new Map<string, SiteSymmetryDistortionObservation[]>()
  for (const site of sites) {
    if (!site.coordination) continue
    const ligandKey = site.coordination.ligandCounts.map((ligand) => `${ligand.element}${ligand.count}`).join('')
    const id = `${site.coordination.kind}|${site.element}|${ligandKey}`
    const group = groups.get(id) ?? []
    group.push(site)
    groups.set(id, group)
  }
  return [...groups.entries()].map(([id, group]) => {
    const first = group[0]
    const classGroups = new Map<string, SiteSymmetryDistortionObservation[]>()
    for (const site of group) {
      const classification = site.symmetry.classification!
      const classGroup = classGroups.get(classification) ?? []
      classGroup.push(site)
      classGroups.set(classification, classGroup)
    }
    const symmetryClasses = [...classGroups.entries()].map(([classification, classSites]) => ({
      classification,
      stabilizerOrder: classSites[0].symmetry.stabilizerOrder,
      siteCount: classSites.length,
      mineralCount: new Set(classSites.map((site) => site.mineralId)).size,
      siteRefs: classSites.map(reference),
      metrics: Object.fromEntries(METRIC_IDS.map((metric) => [metric, summarizeMetric(classSites, metric)])) as Record<MetricId, MetricSummary>,
    })).sort((a, b) => a.classification.localeCompare(b.classification))
    const completeMetrics = group.every((site) => METRIC_IDS.every((metric) => site.metricEligibility[metric]))
    return {
      id,
      label: chemistryLabel(first.coordination!.kind, first.element, first.coordination!.ligandCounts),
      kind: first.coordination!.kind,
      centralElement: first.element,
      ligandCounts: first.coordination!.ligandCounts,
      siteCount: group.length,
      mineralCount: new Set(group.map((site) => site.mineralId)).size,
      symmetryClassCount: symmetryClasses.length,
      symmetryClasses,
      orderingConsistency: orderingConsistency(group),
      adequate: group.length >= 3 && symmetryClasses.length >= 2 && first.coordination!.ligandCounts.length === 1 && completeMetrics,
    }
  }).sort((a, b) => b.siteCount - a.siteCount || a.id.localeCompare(b.id))
}

function buildSameClassComparisons(sites: SiteSymmetryDistortionObservation[], strata: ComparisonStratum[]): SameClassComparison[] {
  const comparisons: SameClassComparison[] = []
  for (const stratum of strata) {
    for (const symmetryClass of stratum.symmetryClasses) {
      if (symmetryClass.mineralCount < 2) continue
      const group = sites.filter((site) =>
        site.coordination?.kind === stratum.kind &&
        site.element === stratum.centralElement &&
        site.symmetry.classification === symmetryClass.classification &&
        site.coordination.ligandCounts.map((ligand) => `${ligand.element}${ligand.count}`).join('') === stratum.ligandCounts.map((ligand) => `${ligand.element}${ligand.count}`).join(''),
      )
      comparisons.push({
        stratumId: stratum.id,
        classification: symmetryClass.classification,
        siteRefs: group.map(reference),
        metrics: Object.fromEntries(METRIC_IDS.map((metric) => [metric, summarizeMetric(group, metric)])) as Record<MetricId, MetricSummary>,
      })
    }
  }
  return comparisons.sort((a, b) => a.stratumId.localeCompare(b.stratumId) || a.classification.localeCompare(b.classification))
}

function metricRange(summary: MetricSummary): string {
  return summary.count === 0 ? 'not applicable' : `${summary.min}–${summary.max} (n=${summary.count})`
}

function buildFindings(
  eligible: SiteSymmetryDistortionObservation[],
  strata: ComparisonStratum[],
  primaryStratumId: string | null,
  sameClass: SameClassComparison[],
): string[] {
  const findings: string[] = []
  const primary = strata.find((stratum) => stratum.id === primaryStratumId)
  if (primary) {
    findings.push(
      `${primary.label} is the only adequate chemistry-matched primary stratum: ${primary.siteCount} sites from ${primary.mineralCount} minerals and ${primary.symmetryClassCount} site-symmetry classes.`,
    )
    for (const symmetryClass of primary.symmetryClasses) {
      findings.push(
        `${primary.label}, site symmetry ${symmetryClass.classification} (order ${symmetryClass.stabilizerOrder}; n=${symmetryClass.siteCount}): Δ ${metricRange(symmetryClass.metrics.delta)}; λ ${metricRange(symmetryClass.metrics.lambda)}; σ² ${metricRange(symmetryClass.metrics.sigma2)}.`,
      )
    }
  } else {
    findings.push('No chemistry-matched stratum reaches the pre-registered adequate-sample threshold.')
  }
  for (const comparison of sameClass) {
    findings.push(
      `The same site-symmetry class ${comparison.classification} occurs in multiple minerals within ${comparison.stratumId}: σ² ranges from ${metricRange(comparison.metrics.sigma2)}, showing within-class cross-mineral variation.`,
    )
  }
  const inconsistent = strata.filter((stratum) => stratum.orderingConsistency === 'inconsistent')
  if (inconsistent.length > 0) {
    findings.push(`Within matched strata, metric orderings differ for ${inconsistent.map((stratum) => stratum.id).join(', ')}; a common Δ/λ/σ² ranking is not inferred.`)
  }
  const consistent = strata.filter((stratum) => stratum.orderingConsistency === 'consistent')
  if (consistent.length > 0) {
    findings.push(`Metric orderings agree within ${consistent.map((stratum) => stratum.id).join(', ')}, but these small supporting strata are not independent replications.`)
  }
  findings.push(`The registered comparison has ${eligible.length} eligible sites and does not establish a monotonic relationship between stabilizer order and any distortion metric.`)
  return findings
}

function baseResult(sourceChecks: SourceCheck[]): ResultBase {
  return {
    question: SITE_SYMMETRY_DISTORTION_QUESTION,
    verdict: 'NOT EVALUABLE',
    scientificOutcome: 'not-evaluable',
    valueClass: 'calculated',
    method: METHOD,
    eligibility: SITE_SYMMETRY_DISTORTION_ELIGIBILITY,
    comparisonRules: SITE_SYMMETRY_DISTORTION_COMPARISON_RULES,
    metricDefinitions: SITE_SYMMETRY_DISTORTION_METRICS,
    limitations: SITE_SYMMETRY_DISTORTION_LIMITATIONS,
    sourceChecks,
    observations: [],
    eligibleObservations: [],
    exclusions: [],
    strata: [],
    primaryStratumId: null,
    supportingStratumIds: [],
    sameClassComparisons: [],
    findings: [],
  }
}

export async function evaluateSiteSymmetryDistortion(records: readonly MineralRecord[]): Promise<SiteSymmetryDistortionResult> {
  const byId = new Map(records.map((record) => [record.id, record]))
  const missing = SITE_SYMMETRY_DISTORTION_REGISTRATION.filter((source) => !byId.has(source.id))
  if (missing.length > 0) {
    return { ...baseResult([]), status: 'not-evaluable', reason: `Missing frozen source records: ${missing.map((source) => source.id).join(', ')}.` }
  }
  if (byId.size !== SITE_SYMMETRY_DISTORTION_REGISTRATION.length) {
    return { ...baseResult([]), status: 'not-evaluable', reason: 'Duplicate or unexpected record identities prevent a frozen nine-source comparison.' }
  }

  const sourceChecks: SourceCheck[] = []
  for (const registration of SITE_SYMMETRY_DISTORTION_REGISTRATION) {
    const record = byId.get(registration.id)!
    const actualSha256 = await sha256Hex(record.structure.rawCif)
    const actualByteLength = new TextEncoder().encode(record.structure.rawCif).byteLength
    sourceChecks.push({
      id: registration.id,
      fileName: registration.fileName,
      expectedSha256: registration.sha256,
      actualSha256,
      expectedByteLength: registration.byteLength,
      actualByteLength,
      hashVerified: actualSha256 === registration.sha256,
      byteLengthVerified: actualByteLength === registration.byteLength,
    })
  }
  const invalidSource = sourceChecks.find((source) => !source.hashVerified || !source.byteLengthVerified)
  if (invalidSource) {
    const reason = !invalidSource.hashVerified
      ? `${invalidSource.id}: raw CIF SHA-256 mismatch.`
      : `${invalidSource.id}: raw CIF UTF-8 byte-length mismatch.`
    return { ...baseResult(sourceChecks), status: 'not-evaluable', reason }
  }

  const observations: SiteSymmetryDistortionObservation[] = []
  for (const registration of SITE_SYMMETRY_DISTORTION_REGISTRATION) {
    const record = byId.get(registration.id)!
    const symmetry = analyzeSiteSymmetry(record.structure)
    const distortion = distortionAnalysis(record.structure)
    if (symmetry.sites.length !== record.structure.sites.length || distortion.sites.length !== record.structure.sites.length) {
      return { ...baseResult(sourceChecks), status: 'not-evaluable', reason: `${record.id}: site-analysis inventory does not match the CIF atom-site inventory.` }
    }
    for (const [depositedIndex, deposited] of record.structure.sites.entries()) {
      const siteSymmetry = symmetry.sites[depositedIndex]
      const siteDistortion = distortion.sites[depositedIndex]
      if (!siteSymmetry || !siteDistortion ||
        siteSymmetry.siteIndex !== depositedIndex || siteDistortion.siteIndex !== depositedIndex ||
        siteSymmetry.siteLabel !== deposited.label || siteDistortion.label !== deposited.label ||
        siteSymmetry.element !== deposited.element || siteDistortion.element !== deposited.element ||
        siteSymmetry.depositedMultiplicity !== deposited.multiplicity || siteDistortion.multiplicity !== deposited.multiplicity) {
        return { ...baseResult(sourceChecks), status: 'not-evaluable', reason: `${record.id}: siteIndex ${depositedIndex} failed label/element/multiplicity join validation.` }
      }
      const reasons: string[] = []
      if (!ELIGIBLE_SYMMETRY.has(siteSymmetry.classificationStatus)) {
        reasons.push(`Site symmetry is ${siteSymmetry.classificationStatus}.`)
      }
      if (siteSymmetry.classification === null) reasons.push('No supported site point-group classification.')
      let coordination: SiteSymmetryDistortionObservation['coordination'] = null
      let unsupportedCoordination: number | null = null
      let metrics: DistortionMetrics | null = null
      const metricEligibility: Record<MetricId, boolean> = { delta: false, lambda: false, sigma2: false }
      if (!siteDistortion.result.supported) {
        unsupportedCoordination = siteDistortion.result.coordination
        reasons.push(`Polyhedral distortion unsupported: ${siteDistortion.result.reason}`)
      } else {
        const result = siteDistortion.result.metrics
        const ligandCounts = [...result.ligandCounts].sort((a, b) => a.element.localeCompare(b.element))
        coordination = { kind: result.kind, coordination: result.coordination, ligandCounts }
        const deltaFinite = Number.isFinite(result.bondLengthDistortion)
        const sigmaFinite = Number.isFinite(result.angularVariance)
        const lambdaFinite = result.quadraticElongation === null || Number.isFinite(result.quadraticElongation)
        if (!deltaFinite) reasons.push('Baur distortion Δ is non-finite.')
        if (!sigmaFinite) reasons.push('Angular variance σ² is non-finite.')
        if (!lambdaFinite) reasons.push('Quadratic elongation λ is non-finite.')
        if (deltaFinite && sigmaFinite && lambdaFinite && reasons.length === 0) {
          metrics = {
            delta: result.bondLengthDistortion,
            lambda: result.quadraticElongation,
            sigma2: result.angularVariance,
          }
          metricEligibility.delta = true
          metricEligibility.lambda = result.quadraticElongation !== null
          metricEligibility.sigma2 = true
        }
      }
      observations.push({
        mineralId: record.id,
        mineralName: record.name,
        formula: record.formula,
        siteIndex: depositedIndex,
        siteLabel: deposited.label,
        element: deposited.element,
        multiplicity: deposited.multiplicity,
        symmetry: {
          classification: siteSymmetry.classification,
          stabilizerOrder: siteSymmetry.stabilizerOrder,
          literalStabilizerOrder: siteSymmetry.literalStabilizerOrder,
          status: siteSymmetry.classificationStatus,
          tolerance: siteSymmetry.tolerance,
          multiplicityComparison: siteSymmetry.multiplicityComparison,
        },
        coordination,
        unsupportedCoordination,
        metrics,
        metricEligibility,
        eligible: reasons.length === 0,
        exclusionReasons: reasons,
      })
    }
  }

  const eligible = observations.filter((site) => site.eligible)
  const exclusions = observations.filter((site) => !site.eligible)
  const strata = buildStrata(eligible)
  const adequate = strata.filter((stratum) => stratum.adequate).sort((a, b) => b.siteCount - a.siteCount || a.id.localeCompare(b.id))
  const primaryStratumId = adequate[0]?.id ?? null
  const supportingStratumIds = strata
    .filter((stratum) => !stratum.adequate && stratum.siteCount >= 2 && stratum.symmetryClassCount >= 2 && stratum.ligandCounts.length === 1)
    .map((stratum) => stratum.id)
    .sort()
  const sameClass = buildSameClassComparisons(eligible, strata)
  const verdict: SiteSymmetryDistortionVerdict = adequate.length >= 2 ? 'GO' : adequate.length === 1 ? 'CONDITIONAL GO' : 'NO-GO'
  const scientificOutcome = adequate.length >= 2 ? 'descriptive-result' : adequate.length === 1 ? 'conditional-descriptive-result' : 'no-go'
  const findings = buildFindings(eligible, strata, primaryStratumId, sameClass)
  return {
    ...baseResult(sourceChecks),
    status: 'evaluable',
    verdict,
    scientificOutcome,
    siteCount: observations.length,
    eligibleSiteCount: eligible.length,
    excludedSiteCount: exclusions.length,
    mineralCount: sourceChecks.length,
    observations,
    eligibleObservations: eligible,
    exclusions,
    strata,
    primaryStratumId,
    supportingStratumIds,
    sameClassComparisons: sameClass,
    findings,
  }
}
