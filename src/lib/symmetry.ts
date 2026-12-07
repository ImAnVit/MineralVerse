import { SpaceGroup, SpaceGroupsData, type SpaceGroupInfo } from '@chemistry/space-groups'

export interface SymOp {
  rot: number[][]
  trans: number[]
}

export type Vec3 = [number, number, number]

export function parseSymop(expr: string): SymOp | null {
  const parts = expr.split(',')
  if (parts.length !== 3) return null
  const rot = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  const trans = [0, 0, 0]
  const axisIndex: Record<string, number> = { x: 0, y: 1, z: 2 }

  for (let c = 0; c < 3; c++) {
    const s = parts[c].replace(/\s+/g, '')
    if (!s) return null
    const re = /([+-]?)(?:(\d+)\/(\d+)|(\d+(?:\.\d*)?|\.\d+))?([xyz])?/y
    let pos = 0
    while (pos < s.length) {
      re.lastIndex = pos
      const m = re.exec(s)
      if (!m || m[0] === '') return null
      const sign = m[1] === '-' ? -1 : 1
      let coef: number | null = null
      if (m[2] !== undefined && m[3] !== undefined) {
        const d = parseInt(m[3], 10)
        if (d === 0) return null
        coef = parseInt(m[2], 10) / d
      } else if (m[4] !== undefined) {
        coef = parseFloat(m[4])
      }
      const variable = m[5]
      if (variable) {
        if (coef !== null && Math.abs(coef) !== 1) return null
        rot[c][axisIndex[variable]] += sign * (coef ?? 1)
      } else {
        if (coef === null) return null
        trans[c] += sign * coef
      }
      pos = re.lastIndex
    }
  }
  for (const row of rot) for (const v of row) if (![-1, 0, 1].includes(v)) return null
  return { rot, trans }
}

export function applySymop(op: SymOp, f: Vec3): Vec3 {
  const out: Vec3 = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    let v = op.trans[c]
    for (let k = 0; k < 3; k++) v += op.rot[c][k] * f[k]
    out[c] = v - Math.floor(v)
    if (out[c] >= 1) out[c] = 0
  }
  return out
}

export function fracClose(a: Vec3, b: Vec3, tol: number): boolean {
  for (let c = 0; c < 3; c++) {
    let d = a[c] - b[c]
    d -= Math.round(d)
    if (Math.abs(d) > tol) return false
  }
  return true
}

function matMul(a: number[][], b: number[][]): number[][] {
  const r = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let s = 0
      for (let k = 0; k < 3; k++) s += a[i][k] * b[k][j]
      r[i][j] = s
    }
  return r
}

// (a ∘ b)(x) = a.rot·(b.rot·x + b.trans) + a.trans. Translation is left
// unwrapped here; opKey normalizes mod 1 so closure comparison is shift-invariant.
export function composeOps(a: SymOp, b: SymOp): SymOp {
  const rot = matMul(a.rot, b.rot)
  const trans = [0, 1, 2].map((i) => {
    let t = a.trans[i]
    for (let k = 0; k < 3; k++) t += a.rot[i][k] * b.trans[k]
    return t
  })
  return { rot, trans }
}

const mod1 = (t: number): number => {
  const r = t - Math.floor(t)
  return Math.round(r * 1e6) / 1e6
}

export function opKey(op: SymOp): string {
  return `${op.rot.flat().join(',')}|${op.trans.map(mod1).join(',')}`
}

const IDENTITY: SymOp = { rot: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], trans: [0, 0, 0] }

// A finite set of operations closed under composition and containing the
// identity is a group (inverses follow from finiteness). Translations are
// compared mod 1 because the data stores e.g. "-y+1" equivalently to "-y".
export function checkClosure(ops: SymOp[]): { closed: boolean; hasIdentity: boolean } {
  const keys = new Set(ops.map(opKey))
  const hasIdentity = keys.has(opKey(IDENTITY))
  let closed = true
  outer: for (const a of ops) {
    for (const b of ops) {
      if (!keys.has(opKey(composeOps(a, b)))) {
        closed = false
        break outer
      }
    }
  }
  return { closed, hasIdentity }
}

export interface ResolvedSpaceGroup {
  number: number
  hm: string
  hall: string
  operations: string[]
  settingLabel: string
  source: 'hall' | 'hm-number' | 'number'
}

export interface SpaceGroupQuery {
  itNumber: number | null
  hm: string | null
  hall: string | null
}

const normHM = (s: string): string =>
  s.replace(/\s+/g, '').replace(/_/g, '').replace(/:?[HRS]$/, '')

const settingHint = (hm: string): 'H' | 'R' | null => {
  if (/:H$/.test(hm) || /\sH$/.test(hm)) return 'H'
  if (/:R$/.test(hm) || /\sR$/.test(hm)) return 'R'
  return null
}

const isHexagonalR = (e: SpaceGroupInfo): boolean => /^-?R/.test(e.hs)
const isRhombohedralR = (e: SpaceGroupInfo): boolean => /^-?P/.test(e.hs) && e.hs.includes('3*')

function pickSetting(candidates: SpaceGroupInfo[], hm: string | null): SpaceGroupInfo {
  if (candidates.length === 1) return candidates[0]
  const hint = hm ? settingHint(hm) : null
  if (hint === 'H') return candidates.find(isHexagonalR) ?? candidates[0]
  if (hint === 'R') return candidates.find(isRhombohedralR) ?? candidates[0]
  if (hm) {
    const n = normHM(hm)
    const match = candidates.find((x) => normHM(x.hm) === n)
    if (match) return match
  }
  // candidates[0] is the standard International Tables setting (hexagonal for R).
  return candidates[0]
}

function toResolved(e: SpaceGroupInfo, source: ResolvedSpaceGroup['source']): ResolvedSpaceGroup {
  let settingLabel = e.hm
  if (isHexagonalR(e)) settingLabel = `${e.hm} (hexagonal setting)`
  else if (isRhombohedralR(e)) settingLabel = `${e.hm} (rhombohedral setting)`
  return { number: e.id, hm: e.hm, hall: e.hs, operations: e.s, settingLabel, source }
}

function findByHall(hall: string): SpaceGroupInfo | null {
  const direct = SpaceGroup.getByHallName(hall)
  if (direct) return direct
  const n = hall.replace(/\s+/g, '')
  return SpaceGroupsData.find((e) => e.hs.replace(/\s+/g, '') === n) ?? null
}

function findByHM(hm: string): SpaceGroupInfo | null {
  const direct = SpaceGroup.getByHMName(hm)
  if (direct) return direct
  const n = normHM(hm)
  return SpaceGroupsData.find((e) => normHM(e.hm) === n) ?? null
}

// Resolution order: Hall symbol (precise setting + origin) → IT number (with HM
// to disambiguate the setting) → HM alone. Never fabricates P1; returns null when
// the group cannot be reliably identified so the caller can refuse expansion.
export function resolveSpaceGroup(query: SpaceGroupQuery): ResolvedSpaceGroup | null {
  const { itNumber, hm, hall } = query
  if (hall && hall.trim() && hall !== '?' && hall !== '.') {
    const e = findByHall(hall.trim())
    if (e) return toResolved(e, 'hall')
  }
  if (itNumber !== null && Number.isInteger(itNumber) && itNumber >= 1 && itNumber <= 230) {
    const candidates = SpaceGroupsData.filter((x) => x.id === itNumber)
    if (candidates.length > 0) {
      return toResolved(pickSetting(candidates, hm), hm ? 'hm-number' : 'number')
    }
  }
  if (hm && hm.trim() && hm !== '?' && hm !== '.') {
    const e = findByHM(hm.trim())
    if (e) return toResolved(e, 'hm-number')
  }
  return null
}

export function expectedOpCount(resolved: ResolvedSpaceGroup): number {
  return resolved.operations.length
}

// Operation count is setting-dependent (rhombohedral R groups list n operations
// in the rhombohedral setting and 3n in the hexagonal setting). A provided set
// is valid if its size matches any published setting of the same IT number.
export function opCountsForNumber(itNumber: number): number[] {
  const counts = new Set<number>()
  for (const e of SpaceGroupsData) if (e.id === itNumber) counts.add(e.s.length)
  return [...counts].sort((a, b) => a - b)
}