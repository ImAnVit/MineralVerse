import { buildSupercell } from './crystal'
import type { Lattice, UnitCellAtom } from '../types/mineral'

export const ATOM_INSTANCE_BUDGET = 2400
export const MAX_SUPERCELL_AXIS = 3

export type MaxSupercell = 0 | 1 | 2 | 3
export type Supercell = [number, number, number]

export interface StructureGeometry {
  atoms: UnitCellAtom[]
  lattice: Lattice
}

export interface SupercellBudget {
  requested: Supercell
  max: MaxSupercell
  effective: Supercell | null
}

const maxCache = new WeakMap<UnitCellAtom[], Map<boolean, MaxSupercell>>()

const CANDIDATES: readonly MaxSupercell[] = [3, 2, 1]

function computeMax(structure: StructureGeometry, completeSurface: boolean): MaxSupercell {
  for (const n of CANDIDATES) {
    if (structure.atoms.length * n * n * n > ATOM_INSTANCE_BUDGET) continue
    const built = buildSupercell(structure.atoms, structure.lattice, [n, n, n], completeSurface)
    if (built.atoms.length <= ATOM_INSTANCE_BUDGET) return n
  }
  return 0
}

export function maxEqualSupercell(structure: StructureGeometry, completeSurface: boolean): MaxSupercell {
  let perSurface = maxCache.get(structure.atoms)
  if (!perSurface) {
    perSurface = new Map()
    maxCache.set(structure.atoms, perSurface)
  }
  const cached = perSurface.get(completeSurface)
  if (cached !== undefined) return cached
  const max = computeMax(structure, completeSurface)
  perSurface.set(completeSurface, max)
  return max
}

function axisValue(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_SUPERCELL_AXIS, Math.max(1, Math.round(value)))
    : 1
}

export function sanitizeSupercell(requested: readonly unknown[] | null | undefined): Supercell {
  return [axisValue(requested?.[0]), axisValue(requested?.[1]), axisValue(requested?.[2])]
}

// max 0 means even 1×1×1 is over budget; the return value must not be built.
export function clampSupercell(requested: readonly unknown[] | null | undefined, max: MaxSupercell): Supercell {
  const limit = max > 0 ? max : 1
  const req = sanitizeSupercell(requested)
  return [Math.min(req[0], limit), Math.min(req[1], limit), Math.min(req[2], limit)]
}

export function resolveSupercellBudget(
  structure: StructureGeometry,
  completeSurface: boolean,
  requested: readonly unknown[] | null | undefined,
): SupercellBudget {
  const safeRequested = sanitizeSupercell(requested)
  const max = maxEqualSupercell(structure, completeSurface)
  return {
    requested: safeRequested,
    max,
    effective: max === 0 ? null : clampSupercell(safeRequested, max),
  }
}

export function formatSupercell(supercell: readonly number[]): string {
  return supercell.join('×')
}

export function formatAtomCount(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function supercellReductionNotice(requested: Supercell, effective: Supercell | null): string | null {
  if (!effective) return null
  if (requested.every((v, i) => v === effective[i])) return null
  return `Showing ${formatSupercell(effective)} instead of the requested ${formatSupercell(requested)}: the display budget is ${formatAtomCount(ATOM_INSTANCE_BUDGET)} atoms.`
}

export function budgetUnavailableMessage(atomCount: number): string {
  return `3D display is unavailable: this unit cell has ${formatAtomCount(atomCount)} atoms, more than the ${formatAtomCount(ATOM_INSTANCE_BUDGET)}-atom display budget. The scientific data tabs remain available.`
}
