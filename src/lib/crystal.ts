import type { Lattice, UnitCellAtom } from '../types/mineral'
import { elementInfo } from './chemistry'

export type Vec3 = [number, number, number]

export function latticeVectors(l: Lattice): [Vec3, Vec3, Vec3] {
  const { a, b, c, alpha, beta, gamma } = l
  const d2r = Math.PI / 180
  const ca = Math.cos(alpha * d2r)
  const cb = Math.cos(beta * d2r)
  const cg = Math.cos(gamma * d2r)
  const sg = Math.sin(gamma * d2r)
  const cx = c * cb
  const cy = (c * (ca - cb * cg)) / sg
  const cz = Math.sqrt(Math.max(0, c * c - cx * cx - cy * cy))
  return [
    [a, 0, 0],
    [b * cg, b * sg, 0],
    [cx, cy, cz],
  ]
}

export function fracToCart(f: Vec3, v: [Vec3, Vec3, Vec3]): Vec3 {
  return [
    f[0] * v[0][0] + f[1] * v[1][0] + f[2] * v[2][0],
    f[0] * v[0][1] + f[1] * v[1][1] + f[2] * v[2][1],
    f[0] * v[0][2] + f[1] * v[1][2] + f[2] * v[2][2],
  ]
}

export interface DisplayAtom {
  key: number
  element: string
  label: string
  cart: Vec3
  fract: Vec3
  cellOffset: Vec3
  siteIndex: number
  boundary: boolean
  occupancy: number
}

export interface Bond {
  a: number
  b: number
  length: number
}

export interface SupercellResult {
  atoms: DisplayAtom[]
  bonds: Bond[]
  radius: number
  center: Vec3
  extent: Vec3
}

export const BOND_TOLERANCE = 1.25
const MIN_BOND = 0.4

export function bondCutoff(e1: string, e2: string): number {
  return (elementInfo(e1).covalentRadius + elementInfo(e2).covalentRadius) * BOND_TOLERANCE
}

function dist2(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0]
  const dy = a[1] - b[1]
  const dz = a[2] - b[2]
  return dx * dx + dy * dy + dz * dz
}

export function buildSupercell(
  atoms: UnitCellAtom[],
  lattice: Lattice,
  n: [number, number, number],
  completeSurface: boolean,
): SupercellResult {
  const v = latticeVectors(lattice)
  const core: DisplayAtom[] = []
  const extended: DisplayAtom[] = []
  let key = 0

  const pushAtom = (a: UnitCellAtom, off: Vec3, boundary: boolean, list: DisplayAtom[]) => {
    const f: Vec3 = [a.fract[0] + off[0], a.fract[1] + off[1], a.fract[2] + off[2]]
    list.push({
      key: key++,
      element: a.element,
      label: a.label,
      cart: fracToCart(f, v),
      fract: f,
      cellOffset: off,
      siteIndex: a.siteIndex,
      boundary,
      occupancy: a.occupancy,
    })
  }

  for (let i = 0; i < n[0]; i++)
    for (let j = 0; j < n[1]; j++)
      for (let k = 0; k < n[2]; k++)
        for (const a of atoms) pushAtom(a, [i, j, k], false, core)

  if (completeSurface) {
    for (let i = -1; i <= n[0]; i++)
      for (let j = -1; j <= n[1]; j++)
        for (let k = -1; k <= n[2]; k++) {
          const inside = i >= 0 && i < n[0] && j >= 0 && j < n[1] && k >= 0 && k < n[2]
          if (inside) continue
          for (const a of atoms) pushAtom(a, [i, j, k], true, extended)
        }
  }

  const all = completeSurface ? [...core, ...extended] : core
  const coreCount = core.length
  const bonds: Bond[] = []
  const bondedExtended = new Set<number>()
  const presentElements = [...new Set(atoms.map((a) => a.element))]
  let maxCutoff = 0
  for (const e1 of presentElements)
    for (const e2 of presentElements) maxCutoff = Math.max(maxCutoff, bondCutoff(e1, e2))
  const maxCut2 = maxCutoff * maxCutoff

  for (let i = 0; i < all.length; i++) {
    const ai = all[i]
    const iCore = i < coreCount
    for (let j = i + 1; j < all.length; j++) {
      const aj = all[j]
      if (!iCore && j >= coreCount) continue
      const d2 = dist2(ai.cart, aj.cart)
      if (d2 > maxCut2 || d2 < MIN_BOND * MIN_BOND) continue
      const cut = bondCutoff(ai.element, aj.element)
      if (d2 <= cut * cut) {
        bonds.push({ a: i, b: j, length: Math.sqrt(d2) })
        if (i >= coreCount) bondedExtended.add(i)
        if (j >= coreCount) bondedExtended.add(j)
      }
    }
  }

  let displayed: DisplayAtom[]
  if (completeSurface) {
    const keptExtended = extended.filter((_, idx) => bondedExtended.has(coreCount + idx))
    displayed = [...core, ...keptExtended]
    const remap = new Map<number, number>()
    displayed.forEach((a, idx) => remap.set(a.key, idx))
    const filteredBonds: Bond[] = []
    for (const bond of bonds) {
      const ka = all[bond.a].key
      const kb = all[bond.b].key
      const na = remap.get(ka)
      const nb = remap.get(kb)
      if (na !== undefined && nb !== undefined) filteredBonds.push({ a: na, b: nb, length: bond.length })
    }
    bonds.length = 0
    bonds.push(...filteredBonds)
  } else {
    displayed = core
  }

  let min: Vec3 = [Infinity, Infinity, Infinity]
  let max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const a of displayed) {
    for (let c = 0; c < 3; c++) {
      min[c] = Math.min(min[c], a.cart[c])
      max[c] = Math.max(max[c], a.cart[c])
    }
  }
  if (!displayed.length) {
    min = [0, 0, 0]
    max = [1, 1, 1]
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  const extent: Vec3 = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
  const radius = Math.max(1, Math.sqrt(extent[0] ** 2 + extent[1] ** 2 + extent[2] ** 2) / 2)

  return { atoms: displayed, bonds, radius, center, extent }
}

export interface Polyhedron {
  centerKey: number
  center: Vec3
  vertices: Vec3[]
  element: string
}

export const ANION_ELEMENTS = new Set(['O', 'H', 'F', 'Cl', 'S', 'N', 'C', 'Se', 'Br', 'I', 'P', 'As'])
export const MIN_COORDINATION = 4

export function neighborIndex(atoms: DisplayAtom[], bonds: Bond[]): Map<number, number[]> {
  const neighbors = new Map<number, number[]>()
  for (const b of bonds) {
    if (!neighbors.has(b.a)) neighbors.set(b.a, [])
    if (!neighbors.has(b.b)) neighbors.set(b.b, [])
    neighbors.get(b.a)!.push(b.b)
    neighbors.get(b.b)!.push(b.a)
  }
  return neighbors
}

// An oxyanion central atom (S in SO4, C in CO3) is a centre in its own right,
// not a terminal ligand of the metal it bridges. A supercell truncates the
// environment of surface copies, so each site's role is read from its most
// coordinated displayed copy rather than from the copy being tested.
export function oxyanionCenterSites(
  atoms: DisplayAtom[],
  neighbors: Map<number, number[]>,
): Set<number> {
  const isAnion = (i: number) => ANION_ELEMENTS.has(atoms[i].element)
  const anionCountBySite = new Map<number, number>()
  for (const [idx, nbrs] of neighbors) {
    const site = atoms[idx].siteIndex
    const count = nbrs.filter(isAnion).length
    anionCountBySite.set(site, Math.max(anionCountBySite.get(site) ?? 0, count))
  }
  return new Set(
    [...anionCountBySite].filter(([, c]) => c >= MIN_COORDINATION).map(([site]) => site),
  )
}

export function findPolyhedra(atoms: DisplayAtom[], bonds: Bond[]): Polyhedron[] {
  const neighbors = neighborIndex(atoms, bonds)
  const isAnion = (i: number) => ANION_ELEMENTS.has(atoms[i].element)
  const centerSites = oxyanionCenterSites(atoms, neighbors)
  const out: Polyhedron[] = []
  for (const [idx, nbrs] of neighbors) {
    const atom = atoms[idx]
    // The covalent-radius cutoff also admits cation–cation contacts (Al–Be,
    // Na–Na, Ca–Ca) and bonds to oxyanion centres. Neither is a ligand.
    const ligands = nbrs.filter((n) => isAnion(n) && !centerSites.has(atoms[n].siteIndex))
    if (ligands.length < MIN_COORDINATION) continue
    out.push({
      centerKey: atom.key,
      center: atom.cart,
      vertices: ligands.map((n) => atoms[n].cart),
      element: atom.element,
    })
  }
  return out
}

export interface BondStat {
  pair: string
  count: number
  min: number
  max: number
  mean: number
}

export interface AngleStat {
  label: string
  count: number
  min: number
  max: number
  mean: number
}

export interface GeometryStats {
  bondStats: BondStat[]
  angleStats: AngleStat[]
}

export function angleAt(center: Vec3, p1: Vec3, p2: Vec3): number {
  const v1 = [p1[0] - center[0], p1[1] - center[1], p1[2] - center[2]]
  const v2 = [p2[0] - center[0], p2[1] - center[1], p2[2] - center[2]]
  const d1 = Math.hypot(...v1)
  const d2 = Math.hypot(...v2)
  if (d1 === 0 || d2 === 0) return 0
  const cos = (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (d1 * d2)
  return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI
}

export function geometryStats(atoms: DisplayAtom[], bonds: Bond[]): GeometryStats {
  const bondGroups = new Map<string, number[]>()
  const adjacency = new Map<number, { other: number }[]>()
  for (const b of bonds) {
    const pair = [atoms[b.a].element, atoms[b.b].element].sort().join('–')
    if (!bondGroups.has(pair)) bondGroups.set(pair, [])
    bondGroups.get(pair)!.push(b.length)
    if (!adjacency.has(b.a)) adjacency.set(b.a, [])
    if (!adjacency.has(b.b)) adjacency.set(b.b, [])
    adjacency.get(b.a)!.push({ other: b.b })
    adjacency.get(b.b)!.push({ other: b.a })
  }
  const bondStats: BondStat[] = [...bondGroups.entries()].map(([pair, lengths]) => ({
    pair,
    count: lengths.length,
    min: Math.min(...lengths),
    max: Math.max(...lengths),
    mean: lengths.reduce((s, x) => s + x, 0) / lengths.length,
  }))

  const angleGroups = new Map<string, number[]>()
  for (const [centerIdx, nbrs] of adjacency) {
    const centerAtom = atoms[centerIdx]
    for (let i = 0; i < nbrs.length; i++) {
      for (let j = i + 1; j < nbrs.length; j++) {
        const a1 = atoms[nbrs[i].other]
        const a2 = atoms[nbrs[j].other]
        const label = `${a1.element}–${centerAtom.element}–${a2.element}`
        const ang = angleAt(centerAtom.cart, a1.cart, a2.cart)
        if (!angleGroups.has(label)) angleGroups.set(label, [])
        angleGroups.get(label)!.push(ang)
      }
    }
  }
  const angleStats: AngleStat[] = [...angleGroups.entries()].map(([label, angles]) => ({
    label,
    count: angles.length,
    min: Math.min(...angles),
    max: Math.max(...angles),
    mean: angles.reduce((s, x) => s + x, 0) / angles.length,
  }))

  return { bondStats, angleStats }
}

export function densityFromCell(z: number, molarMassG: number, volumeA3: number): number {
  return (z * molarMassG) / (6.02214076e23 * volumeA3 * 1e-24)
}

function metricTensor(l: Lattice): number[][] {
  const v = latticeVectors(l)
  const G: number[][] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      G[i][j] = v[i][0] * v[j][0] + v[i][1] * v[j][1] + v[i][2] * v[j][2]
  return G
}

function invert3(m: number[][]): number[][] {
  const det =
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  const inv = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  inv[0][0] = (m[1][1] * m[2][2] - m[1][2] * m[2][1]) / det
  inv[0][1] = (m[0][2] * m[2][1] - m[0][1] * m[2][2]) / det
  inv[0][2] = (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / det
  inv[1][0] = (m[1][2] * m[2][0] - m[1][0] * m[2][2]) / det
  inv[1][1] = (m[0][0] * m[2][2] - m[0][2] * m[2][0]) / det
  inv[1][2] = (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / det
  inv[2][0] = (m[1][0] * m[2][1] - m[1][1] * m[2][0]) / det
  inv[2][1] = (m[0][1] * m[2][0] - m[0][0] * m[2][1]) / det
  inv[2][2] = (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / det
  return inv
}

export interface Reflection {
  h: number
  k: number
  l: number
  d: number
  twoTheta: number | null
}

export const CU_K_ALPHA = 1.5406

export function dSpacing(l: Lattice, h: number, k: number, ll: number): number {
  const Gstar = invert3(metricTensor(l))
  const hkl = [h, k, ll]
  let s = 0
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) s += hkl[i] * Gstar[i][j] * hkl[j]
  return 1 / Math.sqrt(s)
}

export function powderReflections(l: Lattice, maxIndex = 2, limit = 12): Reflection[] {
  const out: Reflection[] = []
  for (let h = 0; h <= maxIndex; h++)
    for (let k = 0; k <= maxIndex; k++)
      for (let ll = 0; ll <= maxIndex; ll++) {
        if (h === 0 && k === 0 && ll === 0) continue
        if (h === 0 && k < 0) continue
        if (h === 0 && k === 0 && ll < 0) continue
        const d = dSpacing(l, h, k, ll)
        const sinTheta = CU_K_ALPHA / (2 * d)
        out.push({
          h,
          k,
          l: ll,
          d,
          twoTheta: sinTheta <= 1 ? (2 * Math.asin(sinTheta) * 180) / Math.PI : null,
        })
      }
  const dKey = (r: Reflection) => Math.round(r.d * 1e6)
  out.sort((x, y) => dKey(y) - dKey(x) || y.h - x.h || y.k - x.k || y.l - x.l)
  const seen = new Set<string>()
  const unique = out.filter((r) => {
    const key = r.d.toFixed(4)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return unique.slice(0, limit)
}