import type { StructureData } from '../types/mineral'
import { angleAt, type Vec3 } from './crystal'
import { parseCif } from './cif'
import { BOND_CRITERION, coordinationShells, type CoordinationShell } from './environment'
import { polyhedralDistortion, type PolyhedralMetrics } from './polyhedral'
import { sha256Hex } from './provenance'
import { applySymop, checkClosure, fracClose, parseSymop, type SymOp } from './symmetry'
import referenceCif from '../data/forsterite.cif?raw'
import pfoCif from '../data/forsterite-pfo.cif?raw'
import rfoCif from '../data/forsterite-rfo.cif?raw'

export const FORSTERITE_REPLICATION_QUESTION =
  'Do PFO and RFO independently reproduce the reference Mg1/Mg2 metric ordering?'

export type ForsteriteDeterminationId = 'reference' | 'pfo' | 'rfo'
export type ForsteriteMetricId = 'bondLengthDistortion' | 'quadraticElongation' | 'angularVariance'
export type ForsteriteSiteName = 'Mg1' | 'Mg2'
export type ForsteriteOrdering = ForsteriteSiteName | 'tie'
export type ForsteriteMetricOutcome = 'reproduced' | 'not-reproduced' | 'not-evaluable'
export type ForsteriteDeterminationOutcome = 'reproduced' | 'not-reproduced' | 'not-evaluable'

export interface ForsteriteDeterminationRegistration {
  id: ForsteriteDeterminationId
  sampleName: string
  codId: string
  amcsdId: string | null
  fileName: string
  sha256: string
  revision: string
  revisionDate: string
  publication: string
  synthesis: string
  temperature: string
  pressure: string | null
}

export const FORSTERITE_REPLICATION_DETERMINATIONS: readonly ForsteriteDeterminationRegistration[] = Object.freeze(([
  {
    id: 'reference',
    sampleName: 'Reference',
    codId: '9000319',
    amcsdId: '0000328',
    fileName: 'forsterite.cif',
    sha256: '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd',
    revision: '303136',
    revisionDate: '2025-11-01',
    publication: 'Smyth and Hazen (1973), American Mineralogist 58, 588–593',
    synthesis: 'Pure synthetic forsterite; accepted reference determination',
    temperature: '298.15 K',
    pressure: null,
  },
  {
    id: 'pfo',
    sampleName: 'PFO',
    codId: '1572968',
    amcsdId: null,
    fileName: 'forsterite-pfo.cif',
    sha256: '6e42f9b34a974b35fc1ea90a5a224f5fb1efbb3cb3dce3daa8488cef32d74151',
    revision: '295660',
    revisionDate: '2024-10-29',
    publication: 'Hanafi et al. (2024), IUCrJ 11(6), DOI 10.1107/S2052252524009722',
    synthesis: 'Independently synthesised pure forsterite (PFO) by ball milling',
    temperature: '295(2) K',
    pressure: null,
  },
  {
    id: 'rfo',
    sampleName: 'RFO',
    codId: '1572969',
    amcsdId: null,
    fileName: 'forsterite-rfo.cif',
    sha256: '3b4bd2cb7ea445b606eed750e6ab67cde94a764a83682b12436b74420013d9cc',
    revision: '295660',
    revisionDate: '2024-10-29',
    publication: 'Hanafi et al. (2024), IUCrJ 11(6), DOI 10.1107/S2052252524009722',
    synthesis: 'Independently synthesised regolith forsterite (RFO) by reverse-strike co-precipitation',
    temperature: '295(2) K',
    pressure: null,
  },
] as const).map((determination) => Object.freeze(determination)))

export const FORSTERITE_REPLICATION_LIMITATIONS: readonly string[] = Object.freeze([
  'Only two independently synthesised replication specimens are compared with one accepted reference determination.',
  'PFO and RFO both originate from one 2024 study, so they are not independent replications of the study itself.',
  'CFO, HFO and COD 9000535 are excluded and do not increase the sample size.',
  'No refinement covariance is available for a defensible uncertainty propagation or statistical significance test.',
  'Point-estimate agreement is not uncertainty-aware ranking stability.',
  'Small numerical differences carry no significance claim.',
  'Symmetry copies and site multiplicities are not independent observations.',
  'No causal or universal conclusion about forsterite distortion is drawn.',
  'No raw metric magnitudes are pooled across determinations and no composite score is formed.',
])

export interface RegisteredMetricDefinition {
  id: ForsteriteMetricId
  label: string
  symbol: string
  unit: string
  decimals: number
  expected: ForsteriteSiteName
}

export const FORSTERITE_REPLICATION_METRICS: readonly RegisteredMetricDefinition[] = Object.freeze(([
  { id: 'bondLengthDistortion', label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 6, expected: 'Mg2' },
  { id: 'quadraticElongation', label: 'Quadratic elongation λ', symbol: 'λ', unit: 'dimensionless', decimals: 9, expected: 'Mg1' },
  { id: 'angularVariance', label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 6, expected: 'Mg1' },
] as const).map((metric) => Object.freeze(metric)))

export const FORSTERITE_MG_O_CUTOFF = 2.5875
export const FORSTERITE_SI_O_GATE = Object.freeze({ min: 1.55, max: 1.85 })
export const FORSTERITE_REPLICATION_SUPERCELL = '1×1×1 core + one boundary shell'

export interface ForsteriteReplicationInput {
  id: ForsteriteDeterminationId
  rawCif: string
}

export const FORSTERITE_REPLICATION_INPUTS: readonly ForsteriteReplicationInput[] = Object.freeze(([
  { id: 'reference', rawCif: referenceCif },
  { id: 'pfo', rawCif: pfoCif },
  { id: 'rfo', rawCif: rfoCif },
] as const).map((input) => Object.freeze(input)))

export interface ForsteriteBondObservation {
  ligandSiteIndex: number
  label: string
  length: number
  relativeOffset: Vec3
}

export interface ForsteriteAngleObservation {
  firstLigand: number
  secondLigand: number
  degrees: number
}

export interface ForsteriteSiteObservation {
  label: ForsteriteSiteName
  siteIndex: number
  multiplicity: number
  stabilizers: string[]
  coordination: 6
  oxygenOnly: true
  bonds: ForsteriteBondObservation[]
  transPairs: [number, number][]
  angles: ForsteriteAngleObservation[]
  metrics: PolyhedralMetrics
}

export interface ForsteriteMetricResult extends RegisteredMetricDefinition {
  mg1: number
  mg2: number
  observed: ForsteriteOrdering
  outcome: ForsteriteMetricOutcome
}

export interface ForsteriteValidationCheck {
  id: 'hash' | 'parse' | 'space-group' | 'site-correspondence' | 'mg-coordination' | 'octahedral-topology' | 'si-o-gate'
  label: string
  passed: boolean
  detail: string
}

export interface ForsteriteDeterminationResult extends ForsteriteDeterminationRegistration {
  hashVerified: boolean
  validation: { status: 'pass' | 'fail'; checks: ForsteriteValidationCheck[] }
  sites: Record<'mg1' | 'mg2', ForsteriteSiteObservation> | null
  metrics: ForsteriteMetricResult[]
  overall: ForsteriteDeterminationOutcome
  reason: string | null
  minSiOAngstrom: number | null
}

export interface ForsteriteMgReplicationResult {
  status: 'complete'
  question: string
  overall: 'supported' | 'not-supported'
  determinations: ForsteriteDeterminationResult[]
  interpretation: string
  bondCriterion: string
  mgOCutoff: number
  siOGate: { min: number; max: number }
  supercell: string
  limitations: readonly string[]
}

type Pair = [number, number]
type Triangle = [number, number, number]

const SITE_NAMES: readonly ForsteriteSiteName[] = ['Mg1', 'Mg2']
const CHECK_LABELS: Record<ForsteriteValidationCheck['id'], string> = {
  hash: 'Frozen SHA-256 identity',
  parse: 'CIF parse and expanded structure',
  'space-group': 'Pnma space group and symmetry closure',
  'site-correspondence': 'Mg1/Mg2 crystallographic correspondence',
  'mg-coordination': 'Oxygen-only CN6 at 2.5875 Å cutoff',
  'octahedral-topology': 'Unique octahedral topology and twelve cis angles',
  'si-o-gate': 'Si–O sanity gate 1.55–1.85 Å',
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])

function check(id: ForsteriteValidationCheck['id'], passed: boolean, detail: string): ForsteriteValidationCheck {
  return { id, label: CHECK_LABELS[id], passed, detail }
}

function baseDetermination(registration: ForsteriteDeterminationRegistration): ForsteriteDeterminationResult {
  return {
    ...registration,
    hashVerified: false,
    validation: { status: 'fail', checks: [] },
    sites: null,
    metrics: [],
    overall: 'not-evaluable',
    reason: null,
    minSiOAngstrom: null,
  }
}

function unavailable(
  registration: ForsteriteDeterminationRegistration,
  checks: ForsteriteValidationCheck[],
  reason: string,
): ForsteriteDeterminationResult {
  const value = baseDetermination(registration)
  value.validation.checks = checks
  value.reason = reason
  return value
}

function periodicCoordinateDifference(a: number, b: number): number {
  const difference = a - b
  return Math.abs(difference - Math.round(difference))
}

function correspondence(structure: StructureData): { valid: boolean; detail: string } {
  const mgSites = structure.sites.filter((site) => site.element === 'Mg')
  const mg1 = structure.sites.find((site) => site.element === 'Mg' && site.label === 'Mg1')
  const mg2 = structure.sites.find((site) => site.element === 'Mg' && site.label === 'Mg2')
  if (mgSites.length !== 2 || !mg1 || !mg2) {
    return { valid: false, detail: 'Exactly one Mg1 and one Mg2 crystallographic site are required.' }
  }
  const mg1Matches = fracClose(mg1.fract, [0, 0, 0], 1e-6)
  const mg2Matches =
    periodicCoordinateDifference(mg2.fract[0], 0) <= 0.02 &&
    Math.abs(mg2.fract[1] - 0.2774) <= 0.002 &&
    Math.min(Math.abs(mg2.fract[2] - 0.25), Math.abs(mg2.fract[2] - 0.75)) <= 1e-6
  if (!mg1Matches || !mg2Matches || mg1.multiplicity !== 4 || mg2.multiplicity !== 4) {
    return { valid: false, detail: 'Mg1 must be the inversion site and Mg2 the corresponding mirror site, both multiplicity 4.' }
  }
  return {
    valid: true,
    detail: `Mg1 ${mg1.fract.join(', ')} and Mg2 ${mg2.fract.join(', ')} correspond to the registered sites; z = 0.25 and 0.75 are equivalent mirror-site representations.`,
  }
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
    matching[0][mask & 1],
    matching[1][(mask >> 1) & 1],
    matching[2][(mask >> 2) & 1],
  ])
}

function uniqueOppositePairs(shell: CoordinationShell): Pair[] | null {
  const points = shell.ligands.map((ligand) => ligand.cart)
  const scale = Math.max(...points.flatMap((point, i) =>
    points.slice(i + 1).map((other) => norm(sub(point, other))),
  ))
  const tolerance = 1e-6 * Math.max(scale, 1)
  const candidates: Pair[][] = []
  for (const matching of perfectMatchings([0, 1, 2, 3, 4, 5])) {
    let valid = true
    for (const [i, j, k] of transversals(matching)) {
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
    if (valid) candidates.push(matching)
  }
  return candidates.length === 1 ? candidates[0] : null
}

function observeSite(
  structure: StructureData,
  shell: CoordinationShell,
): { site: ForsteriteSiteObservation } | { reason: string; stage: 'mg-coordination' | 'octahedral-topology' } {
  if (shell.ligands.length !== 6 || shell.ligands.some((ligand) => ligand.element !== 'O')) {
    return { reason: `${shell.label} does not have exactly six oxygen ligands.`, stage: 'mg-coordination' }
  }
  if (shell.ligands.some((ligand) => ligand.distance > FORSTERITE_MG_O_CUTOFF + 1e-9)) {
    return { reason: `${shell.label} contains an Mg–O contact beyond the frozen 2.5875 Å cutoff.`, stage: 'mg-coordination' }
  }
  const distortion = polyhedralDistortion(shell)
  if (!distortion.supported) return { reason: `${shell.label}: ${distortion.reason}.`, stage: 'octahedral-topology' }
  const metrics = distortion.metrics
  const transPairs = uniqueOppositePairs(shell)
  if (
    metrics.kind !== 'octahedral' || metrics.coordination !== 6 || metrics.angleCount !== 12 ||
    metrics.quadraticElongation === null || metrics.referenceDistance === null || !transPairs
  ) {
    return { reason: `${shell.label} does not report a unique CN6 octahedron with twelve cis angles.`, stage: 'octahedral-topology' }
  }
  const opposites = new Set(transPairs.map(([a, b]) => `${Math.min(a, b)}:${Math.max(a, b)}`))
  const cisPairs: Pair[] = []
  for (let first = 0; first < 6; first++) {
    for (let second = first + 1; second < 6; second++) {
      if (!opposites.has(`${first}:${second}`)) cisPairs.push([first, second])
    }
  }
  const bonds = shell.ligands.map((ligand) => ({
    ligandSiteIndex: ligand.siteIndex,
    label: structure.sites[ligand.siteIndex]?.label ?? 'O',
    length: ligand.distance,
    relativeOffset: ligand.cart.map((value, axis) => value - shell.centre[axis]) as Vec3,
  }))
  const angles = cisPairs.map(([firstLigand, secondLigand]) => ({
    firstLigand,
    secondLigand,
    degrees: angleAt(shell.centre, shell.ligands[firstLigand].cart, shell.ligands[secondLigand].cart),
  }))
  const numericValues = [
    ...bonds.map((bond) => bond.length),
    ...angles.map((angle) => angle.degrees),
    metrics.bondLengthDistortion,
    metrics.quadraticElongation,
    metrics.angularVariance,
    metrics.referenceDistance,
  ]
  if (numericValues.some((value) => !Number.isFinite(value))) {
    return { reason: `${shell.label} produced a non-finite geometric observation.`, stage: 'octahedral-topology' }
  }
  const symmetry = structure.symmetryOperations.map(parseSymop)
  const stabilizers = symmetry.flatMap((operation, index) =>
    operation && fracClose(applySymop(operation, structure.sites[shell.siteIndex].fract), structure.sites[shell.siteIndex].fract, 1e-6)
      ? [structure.symmetryOperations[index]]
      : [],
  )
  if (stabilizers.length !== 2) {
    return { reason: `${shell.label} has ${stabilizers.length} site stabilizers instead of the registered two.`, stage: 'octahedral-topology' }
  }
  return {
    site: {
      label: shell.label as ForsteriteSiteName,
      siteIndex: shell.siteIndex,
      multiplicity: shell.multiplicity,
      stabilizers,
      coordination: 6,
      oxygenOnly: true,
      bonds,
      transPairs,
      angles,
      metrics,
    },
  }
}

function observeStructure(structure: StructureData):
  | { sites: Record<'mg1' | 'mg2', ForsteriteSiteObservation>; minSiOAngstrom: number }
  | { reason: string; stage: 'mg-coordination' | 'octahedral-topology' | 'si-o-gate' } {
  const shells = coordinationShells(structure, [1, 1, 1])
  const observations = {} as Record<'mg1' | 'mg2', ForsteriteSiteObservation>
  for (const label of SITE_NAMES) {
    const matching = shells.filter((shell) => shell.label === label && shell.element === 'Mg')
    if (matching.length !== 1) return { reason: `Expected exactly one ${label} coordination shell; found ${matching.length}.`, stage: 'mg-coordination' }
    const observed = observeSite(structure, matching[0])
    if ('reason' in observed) return observed
    observations[label.toLowerCase() as 'mg1' | 'mg2'] = observed.site
  }
  const silicon = shells.filter((shell) => shell.element === 'Si')
  if (silicon.length !== 1 || silicon[0].ligands.length !== 4 || silicon[0].ligands.some((ligand) => ligand.element !== 'O')) {
    return { reason: 'The Si–O sanity gate requires exactly one crystallographic Si site with four oxygen ligands.', stage: 'si-o-gate' }
  }
  const lengths = silicon[0].ligands.map((ligand) => ligand.distance)
  if (lengths.some((length) => !Number.isFinite(length))) {
    return { reason: 'The Si–O sanity gate rejects non-finite bond distances.', stage: 'si-o-gate' }
  }
  if (lengths.some((length) => length < FORSTERITE_SI_O_GATE.min || length > FORSTERITE_SI_O_GATE.max)) {
    return { reason: `Si–O distances ${lengths.join(', ')} Å fall outside the frozen 1.55–1.85 Å gate.`, stage: 'si-o-gate' }
  }
  return { sites: observations, minSiOAngstrom: Math.min(...lengths) }
}

export function registeredMetricOutcome(
  definition: RegisteredMetricDefinition,
  mg1: number,
  mg2: number,
): ForsteriteMetricResult {
  if (!Number.isFinite(mg1) || !Number.isFinite(mg2)) {
    return { ...definition, mg1, mg2, observed: 'tie', outcome: 'not-evaluable' }
  }
  const observed: ForsteriteOrdering = mg1 === mg2 ? 'tie' : mg1 > mg2 ? 'Mg1' : 'Mg2'
  return { ...definition, mg1, mg2, observed, outcome: observed === definition.expected ? 'reproduced' : 'not-reproduced' }
}

function evaluateValidatedStructure(
  registration: ForsteriteDeterminationRegistration,
  input: ForsteriteReplicationInput,
  hashVerified: boolean,
): ForsteriteDeterminationResult {
  const parsed = parseCif(input.rawCif, `Frozen P1.32 ${registration.sampleName} CIF`)
  const checks = [check('hash', hashVerified, hashVerified ? `SHA-256 ${registration.sha256}` : 'Hash was not verified.')]
  const parsePassed = parsed.structure !== null && parsed.report.errors.length === 0
  checks.push(check('parse', parsePassed, parsePassed ? 'CIF parsed and symmetry-expanded without errors.' : parsed.report.errors.join('; ')))
  if (!parsed.structure || parsed.report.errors.length > 0) return unavailable(registration, checks, 'The frozen CIF could not be parsed and symmetry-expanded.')
  const structure = parsed.structure
  const operations = structure.symmetryOperations.map(parseSymop)
  const closure = checkClosure(operations.filter((operation): operation is SymOp => operation !== null))
  const spaceGroupPassed =
    structure.spaceGroupNumber === 62 && structure.crystalSystem === 'orthorhombic' &&
    operations.length === 8 && operations.every((operation) => operation !== null) && closure.closed && closure.hasIdentity
  checks.push(check('space-group', spaceGroupPassed, spaceGroupPassed ? 'Pnma (#62), eight valid operations, closed and containing identity.' : 'The deposited structure is not the registered closed Pnma (#62) symmetry group.'))
  if (!spaceGroupPassed) return unavailable(registration, checks, 'The frozen Pnma space-group gate failed.')
  const siteCorrespondence = correspondence(structure)
  checks.push(check('site-correspondence', siteCorrespondence.valid, siteCorrespondence.detail))
  if (!siteCorrespondence.valid) return unavailable(registration, checks, siteCorrespondence.detail)
  const observed = observeStructure(structure)
  const mgPassed = 'sites' in observed || observed.stage !== 'mg-coordination'
  checks.push(check('mg-coordination', mgPassed, mgPassed ? 'Mg1 and Mg2 each have six oxygen ligands within 2.5875 Å.' : observed.reason))
  if ('reason' in observed && observed.stage === 'mg-coordination') return unavailable(registration, checks, observed.reason)
  const topologyPassed = 'sites' in observed || observed.stage !== 'octahedral-topology'
  checks.push(check('octahedral-topology', topologyPassed, topologyPassed ? 'Each Mg shell has a unique octahedral topology, three trans pairs and twelve topologically identified cis angles.' : observed.reason))
  if ('reason' in observed && observed.stage === 'octahedral-topology') return unavailable(registration, checks, observed.reason)
  const siPassed = 'sites' in observed
  checks.push(check('si-o-gate', siPassed, siPassed ? `Four Si–O bonds; minimum ${observed.minSiOAngstrom.toFixed(6)} Å, within 1.55–1.85 Å.` : observed.reason))
  if (!('sites' in observed)) return unavailable(registration, checks, observed.reason)
  const metrics = FORSTERITE_REPLICATION_METRICS.map((definition) =>
    registeredMetricOutcome(definition, observed.sites.mg1.metrics[definition.id]!, observed.sites.mg2.metrics[definition.id]!),
  )
  const value = baseDetermination(registration)
  value.hashVerified = true
  value.validation = { status: 'pass', checks }
  value.sites = observed.sites
  value.metrics = metrics
  value.minSiOAngstrom = observed.minSiOAngstrom
  value.overall = metrics.every((metric) => metric.outcome === 'reproduced') ? 'reproduced' : 'not-reproduced'
  return value
}

export async function evaluateForsteriteMgReplication(
  inputs: readonly ForsteriteReplicationInput[] = FORSTERITE_REPLICATION_INPUTS,
): Promise<ForsteriteMgReplicationResult> {
  const registeredIds = new Set(FORSTERITE_REPLICATION_DETERMINATIONS.map((registration) => registration.id))
  const unregisteredIds = inputs.filter((input) => !registeredIds.has(input.id)).map((input) => input.id)
  const membershipFailure = unregisteredIds.length > 0
    ? `Unregistered determination IDs are not permitted: ${[...new Set(unregisteredIds)].join(', ')}.`
    : null
  const preflight = await Promise.all(FORSTERITE_REPLICATION_DETERMINATIONS.map(async (registration) => {
    const matches = inputs.filter((input) => input.id === registration.id)
    if (matches.length !== 1) {
      return { registration, input: null, hashVerified: false, reason: matches.length === 0 ? 'The registered determination is missing.' : 'The registered determination is duplicated.' }
    }
    const actualHash = await sha256Hex(matches[0].rawCif)
    const hashVerified = actualHash === registration.sha256
    return {
      registration,
      input: matches[0],
      hashVerified,
      reason: membershipFailure ?? (hashVerified ? null : `Frozen ${registration.sampleName} CIF hash ${actualHash} does not match ${registration.sha256}.`),
    }
  }))
  const preflightFailure = preflight.find((item) => item.reason !== null)
  const determinations = preflight.map((item) => {
    if (item.reason) {
      return unavailable(item.registration, [check('hash', false, item.reason)], item.reason)
    }
    if (preflightFailure) {
      const reason = 'Analysis withheld because the frozen three-determination input set failed hash or membership validation.'
      return unavailable(item.registration, [check('hash', true, `SHA-256 ${item.registration.sha256}`)], reason)
    }
    return evaluateValidatedStructure(item.registration, item.input!, true)
  })
  const supported = determinations.every((determination) =>
    determination.validation.status === 'pass' && determination.overall === 'reproduced',
  )
  const replicas = determinations.filter((determination) => determination.id !== 'reference')
  const replicasReproduced = replicas.every((determination) => determination.overall === 'reproduced')
  return {
    status: 'complete',
    question: FORSTERITE_REPLICATION_QUESTION,
    overall: supported ? 'supported' : 'not-supported',
    determinations,
    interpretation: supported
      ? 'The reference, PFO and RFO each reproduce Δ → Mg2, λ → Mg1 and σ² → Mg1. Overall point-estimate replication is supported.'
      : replicasReproduced
        ? 'PFO and RFO reproduce the registered point-estimate rankings, but the complete frozen determination set did not pass every structural gate. Overall replication is not supported.'
        : 'Overall point-estimate replication is not supported: at least one required determination is not evaluable or does not reproduce every registered metric ordering.',
    bondCriterion: BOND_CRITERION,
    mgOCutoff: FORSTERITE_MG_O_CUTOFF,
    siOGate: { ...FORSTERITE_SI_O_GATE },
    supercell: FORSTERITE_REPLICATION_SUPERCELL,
    limitations: FORSTERITE_REPLICATION_LIMITATIONS,
  }
}
