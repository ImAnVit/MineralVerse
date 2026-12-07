import type { StructureData } from '../types/mineral'
import {
  BOND_TOLERANCE,
  buildSupercell,
  neighborIndex,
  oxyanionCenterSites,
  type DisplayAtom,
} from './crystal'

export interface SilicateBond {
  ligandSiteIndex: number
  ligandLabel: string
  length: number
  siBridging: boolean
}

export interface SilicateTetrahedron {
  siteIndex: number
  label: string
  element: string
  multiplicity: number
  coordination: number
  bonds: SilicateBond[]
  bridgingCount: number
  nonBridgingCount: number
  bridgingMean: number | null
  bridgingMin: number | null
  bridgingMax: number | null
  nonBridgingMean: number | null
  nonBridgingMin: number | null
  nonBridgingMax: number | null
  mean: number
  min: number
  max: number
}

export interface SilicateResult {
  valueClass: 'calculated'
  supercell: string
  bondCriterion: string
  method: string
  tetrahedra: SilicateTetrahedron[]
}

export type SilicateSiteIssueReason =
  | 'incomplete coordination'
  | 'coordination exceeds four O ligands'

export interface SilicateSiteIssue {
  siteIndex: number
  label: string
  element: string
  coordination: number
  reason: SilicateSiteIssueReason
}

export type SilicateStructureStatus = 'analysable' | 'partial' | 'no-tetrahedra' | 'no-silicon'

export interface SilicateStructureAnalysis extends SilicateResult {
  siSiteCount: number
  issues: SilicateSiteIssue[]
  status: SilicateStructureStatus
  summary: string
}

export const BRIDGING_VERDICT_THRESHOLD = 0.01

export type BridgingVerdict = 'consistent' | 'inconsistent' | 'insufficient contrast' | 'not evaluable'

export interface BridgingContrastInput {
  bridgingMean: number | null
  nonBridgingMean: number | null
}

export interface BridgingContrastResult {
  verdict: BridgingVerdict
  difference: number | null
  threshold: number
}

const DEFAULT_SUPERCELL: [number, number, number] = [1, 1, 1]
const TETRAHEDRAL_COORDINATION = 4

function stats(values: number[]): { mean: number | null; min: number | null; max: number | null } {
  if (values.length === 0) return { mean: null, min: null, max: null }
  return {
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    min: Math.min(...values),
    max: Math.max(...values),
  }
}

function bondLengthMap(atoms: DisplayAtom[], bonds: { a: number; b: number; length: number }[]) {
  const lengths = new Map<string, number>()
  for (const bond of bonds) {
    const key = bond.a < bond.b ? `${bond.a}:${bond.b}` : `${bond.b}:${bond.a}`
    lengths.set(key, bond.length)
  }
  return (i: number, j: number) => {
    const key = i < j ? `${i}:${j}` : `${j}:${i}`
    return lengths.get(key) ?? Math.hypot(
      atoms[i].cart[0] - atoms[j].cart[0],
      atoms[i].cart[1] - atoms[j].cart[1],
      atoms[i].cart[2] - atoms[j].cart[2],
    )
  }
}

/**
 * Maximum number of Si neighbours any displayed copy of each O site has.
 *
 * The boundary shell truncates each copy's coordination, so a per-copy count
 * can under-count bridging at the cell edge. Classification is per
 * crystallographic site; every displayed copy is inspected and the maximum
 * represents the site's true Si coordination.
 */
function siNeighbourCountBySite(
  atoms: DisplayAtom[],
  neighbours: Map<number, number[]>,
): Map<number, number> {
  const counts = new Map<number, number>()
  for (let i = 0; i < atoms.length; i++) {
    if (atoms[i].element !== 'O') continue
    const count = (neighbours.get(i) ?? []).filter((n) => atoms[n].element === 'Si').length
    const site = atoms[i].siteIndex
    counts.set(site, Math.max(counts.get(site) ?? 0, count))
  }
  return counts
}

interface SilicateScan {
  result: SilicateResult
  siSiteCount: number
  issues: SilicateSiteIssue[]
}

/**
 * Coordinate-derived Si-centred tetrahedra and their oxygen bridging, together
 * with every core Si site that did not form a tetrahedron.
 *
 * A reported tetrahedron is a core Si site with exactly four O ligands under
 * the fixed geometric bond criterion. Each ligand is classified with the
 * site-level maximum Si coordination of its oxygen, never with a single
 * boundary copy.
 */
function scanSilicate(
  structure: StructureData,
  supercell: [number, number, number],
): SilicateScan {
  const { atoms, bonds } = buildSupercell(structure.atoms, structure.lattice, supercell, true)
  const neighbours = neighborIndex(atoms, bonds)
  const centerSites = oxyanionCenterSites(atoms, neighbours)
  const lengthBetween = bondLengthMap(atoms, bonds)
  const siCounts = siNeighbourCountBySite(atoms, neighbours)

  const seen = new Set<number>()
  const tetrahedra: SilicateTetrahedron[] = []
  const issues: SilicateSiteIssue[] = []
  let siSiteCount = 0

  for (let i = 0; i < atoms.length; i++) {
    const atom = atoms[i]
    if (atom.boundary || seen.has(atom.siteIndex) || atom.element !== 'Si') continue
    seen.add(atom.siteIndex)
    siSiteCount += 1

    const site = structure.sites[atom.siteIndex]
    const ligands = (neighbours.get(i) ?? []).filter(
      (n) => atoms[n].element === 'O' && !centerSites.has(atoms[n].siteIndex),
    )
    if (ligands.length !== TETRAHEDRAL_COORDINATION) {
      issues.push({
        siteIndex: atom.siteIndex,
        label: site?.label ?? atom.label,
        element: site?.element ?? atom.element,
        coordination: ligands.length,
        reason:
          ligands.length < TETRAHEDRAL_COORDINATION
            ? 'incomplete coordination'
            : 'coordination exceeds four O ligands',
      })
      continue
    }

    const bondsOut: SilicateBond[] = ligands.map((n) => ({
      ligandSiteIndex: atoms[n].siteIndex,
      ligandLabel: structure.sites[atoms[n].siteIndex]?.label ?? atoms[n].label,
      length: lengthBetween(i, n),
      siBridging: (siCounts.get(atoms[n].siteIndex) ?? 0) >= 2,
    }))
    bondsOut.sort((a, b) =>
      a.ligandSiteIndex - b.ligandSiteIndex ||
      a.length - b.length ||
      a.ligandLabel.localeCompare(b.ligandLabel),
    )

    const bridging = bondsOut.filter((b) => b.siBridging).map((b) => b.length)
    const nonBridging = bondsOut.filter((b) => !b.siBridging).map((b) => b.length)
    const bridgingStats = stats(bridging)
    const nonBridgingStats = stats(nonBridging)
    const all = bondsOut.map((b) => b.length)
    const allStats = stats(all)

    tetrahedra.push({
      siteIndex: atom.siteIndex,
      label: site?.label ?? atom.label,
      element: site?.element ?? atom.element,
      multiplicity: site?.multiplicity ?? 1,
      coordination: bondsOut.length,
      bonds: bondsOut,
      bridgingCount: bridging.length,
      nonBridgingCount: nonBridging.length,
      bridgingMean: bridgingStats.mean,
      bridgingMin: bridgingStats.min,
      bridgingMax: bridgingStats.max,
      nonBridgingMean: nonBridgingStats.mean,
      nonBridgingMin: nonBridgingStats.min,
      nonBridgingMax: nonBridgingStats.max,
      mean: allStats.mean ?? 0,
      min: allStats.min ?? 0,
      max: allStats.max ?? 0,
    })
  }

  tetrahedra.sort((a, b) => a.siteIndex - b.siteIndex)
  issues.sort((a, b) => a.siteIndex - b.siteIndex)

  return {
    result: {
      valueClass: 'calculated',
      supercell: `${supercell[0]}×${supercell[1]}×${supercell[2]} core + one boundary shell`,
      bondCriterion:
        `d ≤ ${BOND_TOLERANCE} × (r_cov_i + r_cov_j), where r_cov are covalent radii, ` +
        'with d ≥ 0.4 Å',
      method:
        'Computed geometrically from the deposited coordinates with the fixed bond criterion. ' +
        'This is a geometric analysis, not a bond-order or bond-valence calculation. ' +
        'Source-reported bond lengths are not an input.',
      tetrahedra,
    },
    siSiteCount,
    issues,
  }
}

/**
 * Coordinate-derived Si-centred tetrahedra and their oxygen bridging.
 *
 * A reported tetrahedron is a core Si site with exactly four O ligands under
 * the fixed geometric bond criterion. Each ligand is classified with the
 * site-level maximum Si coordination of its oxygen, never with a single
 * boundary copy.
 */
export function silicateTetrahedra(
  structure: StructureData,
  supercell: [number, number, number] = DEFAULT_SUPERCELL,
): SilicateResult {
  return scanSilicate(structure, supercell).result
}

/**
 * Structure-level result for an arbitrary record, including core Si sites that
 * did not form a tetrahedron. This is the imported-structure entry point: it
 * applies the same fixed geometry engine and deliberately computes no
 * hypothesis verdict.
 */
export function analyseSilicateStructure(
  structure: StructureData,
  supercell: [number, number, number] = DEFAULT_SUPERCELL,
): SilicateStructureAnalysis {
  const scan = scanSilicate(structure, supercell)
  const tetraCount = scan.result.tetrahedra.length
  const status: SilicateStructureStatus =
    scan.siSiteCount === 0
      ? 'no-silicon'
      : tetraCount === 0
        ? 'no-tetrahedra'
        : scan.issues.length > 0
          ? 'partial'
          : 'analysable'

  let summary: string
  if (status === 'no-silicon') {
    summary =
      'No Si sites are present in this structure, so the Si–O tetrahedron analysis does not apply.'
  } else if (status === 'no-tetrahedra') {
    summary =
      `Silicon is present (${scan.siSiteCount} core Si site${scan.siSiteCount === 1 ? '' : 's'}), ` +
      'but no core Si site has exactly four O ligands under the fixed geometric bond criterion.'
  } else if (status === 'partial') {
    summary =
      `${tetraCount} of ${scan.siSiteCount} core Si site${scan.siSiteCount === 1 ? '' : 's'} ` +
      `${tetraCount === 1 ? 'forms a tetrahedron' : 'form tetrahedra'}; ` +
      `${scan.issues.length} site${scan.issues.length === 1 ? ' is' : 's are'} listed with the observed O coordination.`
  } else {
    summary =
      scan.siSiteCount === 1
        ? 'The single core Si site forms a tetrahedron under the fixed geometric bond criterion.'
        : `All ${scan.siSiteCount} core Si sites form tetrahedra under the fixed geometric bond criterion.`
  }

  return {
    ...scan.result,
    siSiteCount: scan.siSiteCount,
    issues: scan.issues,
    status,
    summary,
  }
}

/**
 * Pre-registered within-structure contrast rule. The threshold is operational,
 * relative to coordinate-rounding uncertainty; it is not a significance test.
 */
export function evaluateBridgingContrast(input: BridgingContrastInput): BridgingContrastResult {
  const { bridgingMean, nonBridgingMean } = input
  const threshold = BRIDGING_VERDICT_THRESHOLD
  if (
    bridgingMean === null ||
    nonBridgingMean === null ||
    !Number.isFinite(bridgingMean) ||
    !Number.isFinite(nonBridgingMean)
  ) {
    return { verdict: 'not evaluable', difference: null, threshold }
  }
  const difference = nonBridgingMean - bridgingMean
  if (difference >= threshold) return { verdict: 'consistent', difference, threshold }
  if (difference <= -threshold) return { verdict: 'inconsistent', difference, threshold }
  return { verdict: 'insufficient contrast', difference, threshold }
}