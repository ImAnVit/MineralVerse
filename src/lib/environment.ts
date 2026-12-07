import type { StructureData } from '../types/mineral'
import {
  ANION_ELEMENTS,
  BOND_TOLERANCE,
  buildSupercell,
  neighborIndex,
  oxyanionCenterSites,
  type Vec3,
} from './crystal'

export interface ElementCount {
  element: string
  count: number
}

export interface SiteEnvironment {
  siteIndex: number
  label: string
  element: string
  multiplicity: number
  coordination: number
  neighbourCounts: ElementCount[]
  distanceMin: number | null
  distanceMax: number | null
  distanceMean: number | null
}

export interface CoordinationLigand {
  siteIndex: number
  element: string
  cart: Vec3
  distance: number
}

export interface CoordinationShell {
  siteIndex: number
  label: string
  element: string
  multiplicity: number
  centre: Vec3
  isCation: boolean
  isOxyanionCenter: boolean
  ligands: CoordinationLigand[]
}

export interface SiteEnvironmentsResult {
  valueClass: 'calculated'
  supercell: string
  bondCriterion: string
  method: string
  cationSites: SiteEnvironment[]
  anionSites: SiteEnvironment[]
}

const DEFAULT_SUPERCELL: [number, number, number] = [1, 1, 1]

export const BOND_CRITERION =
  `d ≤ ${BOND_TOLERANCE} × (r_cov_i + r_cov_j), where r_cov are covalent radii, ` +
  'with d ≥ 0.4 Å'

function compareElement(a: ElementCount, b: ElementCount): number {
  return a.element < b.element ? -1 : a.element > b.element ? 1 : 0
}

function tallyLigands(ligands: CoordinationLigand[]): ElementCount[] {
  const counts = new Map<string, number>()
  for (const ligand of ligands) {
    counts.set(ligand.element, (counts.get(ligand.element) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([element, count]) => ({ element, count }))
    .sort(compareElement)
}

function bondLengthMap(
  atoms: { cart: Vec3 }[],
  bonds: { a: number; b: number; length: number }[],
): (i: number, j: number) => number {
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
 * Per-core-site coordination shells, shared by the site-environment summary and
 * the polyhedral distortion analysis. Cation shells contain anionic ligands and
 * exclude oxyanion centres and cation–cation contacts; oxyanion centres contain
 * their anionic ligands; other anion sites contain every bonded neighbour.
 */
export function coordinationShells(
  structure: StructureData,
  supercell: [number, number, number] = DEFAULT_SUPERCELL,
  completeSurface = true,
): CoordinationShell[] {
  const { atoms, bonds } = buildSupercell(structure.atoms, structure.lattice, supercell, completeSurface)
  const neighbours = neighborIndex(atoms, bonds)
  const centerSites = oxyanionCenterSites(atoms, neighbours)
  const lengthBetween = bondLengthMap(atoms, bonds)

  const seen = new Set<number>()
  const shells: CoordinationShell[] = []

  for (let i = 0; i < atoms.length; i++) {
    const atom = atoms[i]
    if (atom.boundary || seen.has(atom.siteIndex)) continue
    seen.add(atom.siteIndex)

    const site = structure.sites[atom.siteIndex]
    const bonded = neighbours.get(i) ?? []
    const isCation = !ANION_ELEMENTS.has(atom.element)
    const isOxyanionCenter = centerSites.has(atom.siteIndex)
    // A group centre's environment is its oxyanion coordination; longer
    // cation contacts admitted by the geometric cutoff are not sulfate or
    // carbonate bonds. Other anions keep the complete bonded tally.
    const environmentIndices = isCation
      ? bonded.filter(
          (n) =>
            ANION_ELEMENTS.has(atoms[n].element) && !centerSites.has(atoms[n].siteIndex),
        )
      : isOxyanionCenter
        ? bonded.filter((n) => ANION_ELEMENTS.has(atoms[n].element))
        : bonded

    shells.push({
      siteIndex: atom.siteIndex,
      label: site?.label ?? atom.label,
      element: site?.element ?? atom.element,
      multiplicity: site?.multiplicity ?? 1,
      centre: atom.cart,
      isCation,
      isOxyanionCenter,
      ligands: environmentIndices.map((n) => ({
        siteIndex: atoms[n].siteIndex,
        element: atoms[n].element,
        cart: atoms[n].cart,
        distance: lengthBetween(i, n),
      })),
    })
  }

  shells.sort((a, b) => a.siteIndex - b.siteIndex)
  return shells
}

/**
 * Coordinate-derived local environments for every crystallographic site.
 *
 * Cation sites report their anionic ligand count and distance statistics.
 * Oxyanion centres report their oxyanion ligands; other anion sites report
 * every bonded neighbour by element.
 * Results are read from core copies of a 1×1×1 cell plus one boundary shell,
 * so no boundary atom is reported as an independent centre.
 */
export function siteEnvironments(
  structure: StructureData,
  supercell: [number, number, number] = DEFAULT_SUPERCELL,
): SiteEnvironmentsResult {
  const shells = coordinationShells(structure, supercell)
  const cationSites: SiteEnvironment[] = []
  const anionSites: SiteEnvironment[] = []

  for (const shell of shells) {
    const distances = shell.isCation ? shell.ligands.map((ligand) => ligand.distance) : []
    const environment: SiteEnvironment = {
      siteIndex: shell.siteIndex,
      label: shell.label,
      element: shell.element,
      multiplicity: shell.multiplicity,
      coordination: shell.ligands.length,
      neighbourCounts: tallyLigands(shell.ligands),
      distanceMin: distances.length ? Math.min(...distances) : null,
      distanceMax: distances.length ? Math.max(...distances) : null,
      distanceMean: distances.length
        ? distances.reduce((sum, length) => sum + length, 0) / distances.length
        : null,
    }

    if (shell.isCation) cationSites.push(environment)
    else anionSites.push(environment)
  }

  return {
    valueClass: 'calculated',
    supercell: `${supercell[0]}×${supercell[1]}×${supercell[2]} core + one boundary shell`,
    bondCriterion: BOND_CRITERION,
    method:
      'Computed from the deposited coordinates with the geometric bond criterion; ' +
      'not a bond-order analysis.',
    cationSites,
    anionSites,
  }
}