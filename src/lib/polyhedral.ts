import type { StructureData } from '../types/mineral'
import { angleAt, ANION_ELEMENTS, type Vec3 } from './crystal'
import {
  BOND_CRITERION,
  coordinationShells,
  type CoordinationShell,
  type ElementCount,
} from './environment'

export type PolyhedralKind = 'tetrahedral' | 'octahedral' | 'trigonal-oxyanion'

export interface PolyhedralMetrics {
  kind: PolyhedralKind
  coordination: number
  ligandCounts: ElementCount[]
  meanBondLength: number
  bondLengthDistortion: number
  quadraticElongation: number | null
  angularVariance: number
  angleCount: number
  angleMin: number
  angleMax: number
  referenceDistance: number | null
}

export type PolyhedralResult =
  | { supported: true; metrics: PolyhedralMetrics }
  | { supported: false; coordination: number; reason: string }

export interface SiteDistortion {
  siteIndex: number
  label: string
  element: string
  multiplicity: number
  result: PolyhedralResult
}

export interface DistortionAnalysis {
  valueClass: 'calculated'
  method: string
  supercell: string
  bondCriterion: string
  sites: SiteDistortion[]
}

export interface DistortionOptions {
  supercell?: [number, number, number]
  completeSurface?: boolean
}

const TETRAHEDRAL_ANGLE = 109.4712
const OCTAHEDRAL_ANGLE = 90
const TRIGONAL_ANGLE = 120
const SHAPE_TOLERANCE = 1e-6

export const DISTORTION_NOTE =
  'Δ = (100/n) Σ |lᵢ − l̄|/l̄. λ = (1/n) Σ (lᵢ/l₀)², where l₀ is the centre-to-vertex ' +
  'distance of a regular tetrahedron or octahedron with the same volume as the ' +
  'observed shell. σ² = Σ (θᵢ − θ₀)²/(m − 1) over the six tetrahedral angles ' +
  '(θ₀ = 109.4712°) or the twelve cis octahedral angles (θ₀ = 90.0000°); trans ' +
  'pairs are taken from the ligand topology, never from angle proximity. A CN 3 ' +
  'oxyanion centre reports Δ and a three-angle deviation from 120.0000°, never λ. ' +
  'Computed from the deposited coordinates; no uncertainty propagation.'

type Pair = [number, number]
type Triangle = [number, number, number]

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2])

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function bondLengthDistortion(distances: number[]): number {
  const lbar = mean(distances)
  if (lbar <= 0) return Number.NaN
  const sum = distances.reduce((acc, length) => acc + Math.abs(length - lbar), 0)
  return (100 / distances.length) * (sum / lbar)
}

function quadraticElongation(distances: number[], reference: number): number {
  const sum = distances.reduce((acc, length) => acc + (length / reference) ** 2, 0)
  return sum / distances.length
}

function angularVariance(angles: number[], ideal: number): number {
  if (angles.length < 2) return 0
  const sum = angles.reduce((acc, angle) => acc + (angle - ideal) ** 2, 0)
  return sum / (angles.length - 1)
}

function ligandTally(shell: CoordinationShell): ElementCount[] {
  const counts = new Map<string, number>()
  for (const ligand of shell.ligands) {
    counts.set(ligand.element, (counts.get(ligand.element) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([element, count]) => ({ element, count }))
    .sort((a, b) => (a.element < b.element ? -1 : a.element > b.element ? 1 : 0))
}

function unsupported(coordination: number, reason: string): PolyhedralResult {
  return { supported: false, coordination, reason }
}

function maxPairDistance(points: Vec3[]): number {
  let max = 0
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) max = Math.max(max, norm(sub(points[i], points[j])))
  }
  return max
}

function angleList(centre: Vec3, points: Vec3[], pairs: Pair[]): number[] {
  return pairs.map(([i, j]) => angleAt(centre, points[i], points[j]))
}

function trigonalResult(shell: CoordinationShell): PolyhedralResult {
  // The shared centre rule needs four anionic ligands (sulfate), so a carbonate
  // carbon is not flagged there. A CN 3 group is recognised here when the site
  // belongs to the oxyanion element class and every ligand is itself an anion.
  const allAnionic = shell.ligands.every((ligand) => ANION_ELEMENTS.has(ligand.element))
  if (!(shell.isOxyanionCenter || ANION_ELEMENTS.has(shell.element)) || !allAnionic) {
    return unsupported(3, 'CN 3 is analysed only at an oxyanion centre with three anionic ligands')
  }
  const points = shell.ligands.map((ligand) => ligand.cart)
  const distances = shell.ligands.map((ligand) => ligand.distance)
  const angles = angleList(shell.centre, points, [
    [0, 1],
    [0, 2],
    [1, 2],
  ])
  return {
    supported: true,
    metrics: {
      kind: 'trigonal-oxyanion',
      coordination: 3,
      ligandCounts: ligandTally(shell),
      meanBondLength: mean(distances),
      bondLengthDistortion: bondLengthDistortion(distances),
      quadraticElongation: null,
      angularVariance: angularVariance(angles, TRIGONAL_ANGLE),
      angleCount: 3,
      angleMin: Math.min(...angles),
      angleMax: Math.max(...angles),
      referenceDistance: null,
    },
  }
}

function tetrahedralResult(shell: CoordinationShell): PolyhedralResult {
  const points = shell.ligands.map((ligand) => ligand.cart)
  const centre = shell.centre
  const scale = maxPairDistance(points)
  const tol = SHAPE_TOLERANCE * Math.max(scale, 1)
  const faces: Triangle[] = [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ]

  for (const face of faces) {
    const normal = cross(sub(points[face[1]], points[face[0]]), sub(points[face[2]], points[face[0]]))
    if (norm(normal) <= tol * tol) {
      return unsupported(4, 'the four ligands are coplanar, so no tetrahedral volume exists')
    }
    const remaining = [0, 1, 2, 3].find((index) => !face.includes(index))!
    const side = dot(sub(points[remaining], points[face[0]]), normal)
    if (Math.abs(side) <= tol * norm(normal)) {
      return unsupported(4, 'the four ligands are coplanar, so no tetrahedral volume exists')
    }
    const centreSide = dot(sub(centre, points[face[0]]), normal)
    if (Math.abs(centreSide) <= tol * norm(normal) || side * centreSide <= 0) {
      return unsupported(4, 'the central site lies outside the ligand tetrahedron')
    }
  }

  const volume =
    Math.abs(
      dot(sub(points[1], points[0]), cross(sub(points[2], points[0]), sub(points[3], points[0]))),
    ) / 6
  if (!(volume > tol * scale * scale)) {
    return unsupported(4, 'the four ligands are coplanar, so no tetrahedral volume exists')
  }

  const reference = Math.cbrt((9 * Math.sqrt(3) * volume) / 8)
  const distances = shell.ligands.map((ligand) => ligand.distance)
  const angles = angleList(centre, points, [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ])
  return {
    supported: true,
    metrics: {
      kind: 'tetrahedral',
      coordination: 4,
      ligandCounts: ligandTally(shell),
      meanBondLength: mean(distances),
      bondLengthDistortion: bondLengthDistortion(distances),
      quadraticElongation: quadraticElongation(distances, reference),
      angularVariance: angularVariance(angles, TETRAHEDRAL_ANGLE),
      angleCount: 6,
      angleMin: Math.min(...angles),
      angleMax: Math.max(...angles),
      referenceDistance: reference,
    },
  }
}

function perfectMatchings(items: number[]): Pair[][] {
  if (items.length === 0) return [[]]
  const [first, ...rest] = items
  const out: Pair[][] = []
  rest.forEach((other, index) => {
    const remaining = rest.filter((_, position) => position !== index)
    for (const tail of perfectMatchings(remaining)) out.push([[first, other], ...tail])
  })
  return out
}

function transversals(matching: Pair[]): Triangle[] {
  return Array.from({ length: 8 }, (_, mask): Triangle => [
    matching[0][mask & 1],
    matching[1][(mask >> 1) & 1],
    matching[2][(mask >> 2) & 1],
  ])
}

function convexVolume(points: Vec3[], faces: Triangle[]): number {
  const centroid = points
    .reduce<Vec3>((acc, point) => [acc[0] + point[0], acc[1] + point[1], acc[2] + point[2]], [0, 0, 0])
    .map((value) => value / points.length) as Vec3
  let volume = 0
  for (const [i, j, k] of faces) {
    volume +=
      Math.abs(
        dot(
          sub(points[i], centroid),
          cross(sub(points[j], centroid), sub(points[k], centroid)),
        ),
      ) / 6
  }
  return volume
}

function octahedralOpposites(shell: CoordinationShell): { matches: Pair[]; volume: number } | null {
  const points = shell.ligands.map((ligand) => ligand.cart)
  const centre = shell.centre
  const scale = maxPairDistance(points)
  const tol = SHAPE_TOLERANCE * Math.max(scale, 1)

  const candidates: { matching: Pair[]; faces: Triangle[]; volume: number }[] = []
  for (const matching of perfectMatchings([0, 1, 2, 3, 4, 5])) {
    const faces = transversals(matching)
    let valid = true
    for (const face of faces) {
      const normal = cross(
        sub(points[face[1]], points[face[0]]),
        sub(points[face[2]], points[face[0]]),
      )
      const length = norm(normal)
      if (length <= tol * tol) {
        valid = false
        break
      }
      const others = [0, 1, 2, 3, 4, 5].filter((index) => !face.includes(index))
      const sides = others.map((index) => dot(sub(points[index], points[face[0]]), normal))
      const centreSide = dot(sub(centre, points[face[0]]), normal)
      const positive = sides.every((side) => side > tol * length)
      const negative = sides.every((side) => side < -tol * length)
      if (
        (!positive && !negative) ||
        Math.abs(centreSide) <= tol * length ||
        Math.sign(centreSide) !== (positive ? 1 : -1)
      ) {
        valid = false
        break
      }
    }
    if (valid) candidates.push({ matching, faces, volume: convexVolume(points, faces) })
  }

  if (candidates.length !== 1) return null
  const { matching, volume } = candidates[0]
  if (!(volume > tol * scale * scale)) return null
  return { matches: matching, volume }
}

function octahedralResult(shell: CoordinationShell): PolyhedralResult {
  const topology = octahedralOpposites(shell)
  if (!topology) {
    return unsupported(
      6,
      'the six ligands do not form a unique octahedral topology, so cis/trans pairs cannot be assigned',
    )
  }
  const points = shell.ligands.map((ligand) => ligand.cart)
  const opposites = new Set(topology.matches.map(([a, b]) => `${Math.min(a, b)}:${Math.max(a, b)}`))
  const cisPairs: Pair[] = []
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      if (!opposites.has(`${i}:${j}`)) cisPairs.push([i, j])
    }
  }
  const reference = Math.cbrt((3 * topology.volume) / 4)
  const distances = shell.ligands.map((ligand) => ligand.distance)
  const angles = angleList(shell.centre, points, cisPairs)
  return {
    supported: true,
    metrics: {
      kind: 'octahedral',
      coordination: 6,
      ligandCounts: ligandTally(shell),
      meanBondLength: mean(distances),
      bondLengthDistortion: bondLengthDistortion(distances),
      quadraticElongation: quadraticElongation(distances, reference),
      angularVariance: angularVariance(angles, OCTAHEDRAL_ANGLE),
      angleCount: cisPairs.length,
      angleMin: Math.min(...angles),
      angleMax: Math.max(...angles),
      referenceDistance: reference,
    },
  }
}

export function polyhedralDistortion(shell: CoordinationShell): PolyhedralResult {
  const coordination = shell.ligands.length
  if (coordination === 3) return trigonalResult(shell)
  if (coordination === 4) return tetrahedralResult(shell)
  if (coordination === 6) return octahedralResult(shell)
  return unsupported(
    coordination,
    `CN ${coordination} is outside the supported envelope (CN 3 oxyanion centres, CN 4, CN 6)`,
  )
}

export function distortionAnalysis(
  structure: StructureData,
  options: DistortionOptions = {},
): DistortionAnalysis {
  const supercell = options.supercell ?? [1, 1, 1]
  const shells = coordinationShells(structure, supercell, options.completeSurface ?? true)
  return {
    valueClass: 'calculated',
    method:
      'Descriptive polyhedral geometry per crystallographic site, computed from the ' +
      'deposited coordinates; not a bond-order or bond-valence analysis.',
    supercell: `${supercell[0]}×${supercell[1]}×${supercell[2]} core + one boundary shell`,
    bondCriterion: BOND_CRITERION,
    sites: shells.map((shell) => ({
      siteIndex: shell.siteIndex,
      label: shell.label,
      element: shell.element,
      multiplicity: shell.multiplicity,
      result: polyhedralDistortion(shell),
    })),
  }
}