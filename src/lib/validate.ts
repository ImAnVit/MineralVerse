import type { CifSite, Lattice, UnitCellAtom, ValidationReport } from '../types/mineral'
import { elementInfo, molarMass, parseFormula } from './chemistry'
import { densityFromCell, fracToCart, latticeVectors, type Vec3 } from './crystal'
import {
  checkClosure,
  fracClose,
  opCountsForNumber,
  resolveSpaceGroup,
  type ResolvedSpaceGroup,
  type SymOp,
} from './symmetry'

const AVOGADRO = 6.02214076e23

// The thresholds this validator applies. Exported so a persisted validation run
// can freeze the exact set that produced it instead of copying the numbers.
export const CONSISTENCY_TOLERANCES = {
  contents_abs_atoms: 0.05,
  contents_rel: 0.02,
  density_rel_warn: 0.02,
  density_rel_error: 0.05,
  density_contents_rel_warn: 0.02,
  clash_error_angstrom: 0.7,
  clash_warn_covalent_factor: 0.8,
  clash_disorder_frac_tol: 0.005,
} as const

const TOL = CONSISTENCY_TOLERANCES

export interface ConsistencyInput {
  lattice: Lattice
  volume: number
  z: number | null
  formulaSum: string | null
  atoms: UnitCellAtom[]
  sites: CifSite[]
  ops: SymOp[]
  resolved: ResolvedSpaceGroup | null
  hmRaw: string
  densityDiffraction: number | null
  densityMeasured: number | null
}

export interface ElementCount {
  element: string
  count: number
}

// Occupancy-weighted contents: a site at 0.25 occupancy contributes 0.25 atoms,
// so disordered (Al,Si) or (Na,K) sites sum to their true chemical proportion.
export function cellContents(atoms: UnitCellAtom[]): ElementCount[] {
  const m = new Map<string, number>()
  for (const a of atoms) m.set(a.element, (m.get(a.element) ?? 0) + a.occupancy)
  return [...m.entries()].map(([element, count]) => ({ element, count }))
}

export function densityFromContents(atoms: UnitCellAtom[], volumeA3: number): number {
  let mass = 0
  for (const a of atoms) mass += a.occupancy * elementInfo(a.element).mass
  return mass / (AVOGADRO * volumeA3 * 1e-24)
}

export interface MinDistance {
  distance: number
  a: number
  b: number
}

function minImageDistance(fa: Vec3, fb: Vec3, v: [Vec3, Vec3, Vec3]): number {
  const d: Vec3 = [0, 0, 0]
  for (let c = 0; c < 3; c++) {
    let df = fa[c] - fb[c]
    df -= Math.round(df)
    d[c] = df
  }
  const cart = fracToCart(d, v)
  return Math.hypot(cart[0], cart[1], cart[2])
}

// Periodic minimum-image distance over the unit cell. Pure geometry: it does not
// skip disorder, so callers that must tolerate co-located partial sites (clash
// detection) apply their own filter.
export function minInteratomicDistance(
  atoms: UnitCellAtom[],
  lattice: Lattice,
): MinDistance | null {
  if (atoms.length < 2) return null
  const v = latticeVectors(lattice)
  let best = Infinity
  let ai = 0
  let bi = 1
  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const dist = minImageDistance(atoms[i].fract, atoms[j].fract, v)
      if (dist < best) {
        best = dist
        ai = i
        bi = j
      }
    }
  }
  return { distance: best, a: ai, b: bi }
}

function compositionCheck(input: ConsistencyInput, report: ValidationReport): void {
  const { z, formulaSum, atoms } = input
  if (z === null || !formulaSum) {
    report.info.push('Z or chemical formula not provided; cell-content composition check skipped.')
    return
  }
  let expectedParts
  try {
    expectedParts = parseFormula(formulaSum)
  } catch {
    report.warnings.push(`Chemical formula "${formulaSum}" could not be parsed; composition check skipped.`)
    return
  }
  const expected = new Map<string, number>()
  for (const p of expectedParts) expected.set(p.element, (expected.get(p.element) ?? 0) + z * p.count)
  const got = new Map(cellContents(atoms).map((c) => [c.element, c.count]))
  const elements = new Set([...expected.keys(), ...got.keys()])
  let missingH = false
  for (const el of elements) {
    const exp = expected.get(el) ?? 0
    const obs = got.get(el) ?? 0
    const absDiff = Math.abs(exp - obs)
    const relDiff = exp > 0 ? absDiff / exp : obs > 0 ? 1 : 0
    if (absDiff <= TOL.contents_abs_atoms || relDiff <= TOL.contents_rel) continue
    if (el === 'H' && obs === 0 && exp > 0) {
      missingH = true
      continue
    }
    report.errors.push(
      `Cell contents for ${el} (${obs.toFixed(3)}) disagree with Z×formula (${exp.toFixed(3)}); ` +
        `difference ${absDiff.toFixed(3)} (${(relDiff * 100).toFixed(1)}%).`,
    )
  }
  if (missingH) {
    report.warnings.push(
      'Hydrogen appears in the chemical formula but no H sites were located; hydrogen positions are unrefined.',
    )
  }
}

function densityCheck(input: ConsistencyInput, report: ValidationReport): void {
  const { z, formulaSum, volume, atoms } = input
  const reported = input.densityDiffraction ?? input.densityMeasured
  let formulaMass: number | null = null
  if (z !== null && formulaSum) {
    try {
      formulaMass = molarMass(formulaSum)
    } catch {
      formulaMass = null
    }
  }
  // Primary: density from Z×formula (counts H even when unlocated) vs reported.
  if (formulaMass !== null && z !== null && reported !== null && reported > 0) {
    const rhoFormula = densityFromCell(z, formulaMass, volume)
    const rel = Math.abs(rhoFormula - reported) / reported
    if (rel > TOL.density_rel_error) {
      report.errors.push(
        `Density from Z×formula (${rhoFormula.toFixed(3)} g/cm³) differs from the reported density ` +
          `(${reported} g/cm³) by ${(rel * 100).toFixed(1)}% (>5%).`,
      )
    } else if (rel > TOL.density_rel_warn) {
      report.warnings.push(
        `Density from Z×formula (${rhoFormula.toFixed(3)} g/cm³) differs from the reported density ` +
          `(${reported} g/cm³) by ${(rel * 100).toFixed(1)}%.`,
      )
    }
  } else if (reported === null) {
    report.info.push('No reported density; density cross-check skipped.')
  }
  // Secondary: located contents vs formula — flags missing atoms / occupancy loss.
  if (formulaMass !== null && z !== null) {
    const rhoFormula = densityFromCell(z, formulaMass, volume)
    const rhoContents = densityFromContents(atoms, volume)
    const rel = Math.abs(rhoContents - rhoFormula) / rhoFormula
    if (rel > TOL.density_contents_rel_warn) {
      report.warnings.push(
        `Density from the located cell contents (${rhoContents.toFixed(3)} g/cm³) differs from Z×formula ` +
          `(${rhoFormula.toFixed(3)} g/cm³) by ${(rel * 100).toFixed(1)}%; atoms may be missing or partially occupied.`,
      )
    }
  }
}

function symmetryCheck(input: ConsistencyInput, report: ValidationReport): void {
  const { ops, resolved, hmRaw } = input
  const closure = checkClosure(ops)
  if (!closure.hasIdentity) {
    report.errors.push('Symmetry operations do not include the identity (x,y,z); the set is not a valid space group.')
  }
  if (!closure.closed) {
    report.errors.push('Symmetry operations are not closed under composition; the set is incomplete or inconsistent.')
  }
  if (resolved) {
    const valid = opCountsForNumber(resolved.number)
    if (!valid.includes(ops.length)) {
      report.errors.push(
        `Symmetry operation count (${ops.length}) is not valid for space group ${resolved.number} ` +
          `(${resolved.settingLabel} expects ${valid.join(' or ')}).`,
      )
    }
    const fromHM = resolveSpaceGroup({ itNumber: null, hm: hmRaw, hall: null })
    if (fromHM && fromHM.number !== resolved.number) {
      report.errors.push(
        `Hermann–Mauguin symbol "${hmRaw}" resolves to space group ${fromHM.number}, ` +
          `but the declared International Tables number is ${resolved.number}.`,
      )
    }
  }
}

function clashCheck(input: ConsistencyInput, report: ValidationReport): void {
  const { atoms, lattice } = input
  if (atoms.length < 2) return
  const v = latticeVectors(lattice)
  let best = Infinity
  let bi = -1
  let bj = -1
  for (let i = 0; i < atoms.length; i++) {
    for (let j = i + 1; j < atoms.length; j++) {
      const A = atoms[i]
      const B = atoms[j]
      // Co-located partial-occupancy sites of different elements are disorder,
      // not a clash: they share a position by design and never coexist.
      if (A.occupancy < 1 && B.occupancy < 1 && fracClose(A.fract, B.fract, TOL.clash_disorder_frac_tol))
        continue
      const dist = minImageDistance(A.fract, B.fract, v)
      if (dist < best) {
        best = dist
        bi = i
        bj = j
      }
    }
  }
  if (bi < 0) return
  const A = atoms[bi]
  const B = atoms[bj]
  if (best < TOL.clash_error_angstrom) {
    report.errors.push(
      `Atoms ${A.label} and ${B.label} are ${best.toFixed(3)} Å apart (<0.7 Å); this is a physically impossible clash.`,
    )
    return
  }
  const isH = A.element === 'H' || B.element === 'H'
  const rSum = elementInfo(A.element).covalentRadius + elementInfo(B.element).covalentRadius
  if (!isH && best < TOL.clash_warn_covalent_factor * rSum) {
    report.warnings.push(
      `Short contact ${A.label}–${B.label}: ${best.toFixed(3)} Å ` +
        `(<0.8× sum of covalent radii ${(TOL.clash_warn_covalent_factor * rSum).toFixed(3)} Å).`,
    )
  }
}

export function validateConsistency(input: ConsistencyInput): ValidationReport {
  const report: ValidationReport = { errors: [], warnings: [], info: [] }
  compositionCheck(input, report)
  densityCheck(input, report)
  symmetryCheck(input, report)
  clashCheck(input, report)
  return report
}