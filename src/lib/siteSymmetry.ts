import type { StructureData } from '../types/mineral'
import {
  applySymop,
  checkClosure,
  composeOps,
  fracClose,
  opKey,
  parseSymop,
  type SymOp,
  type Vec3,
} from './symmetry'

export const SITE_SYMMETRY_TOLERANCE = 1e-6
export const SITE_SYMMETRY_ROUNDING_TOLERANCE = 1e-5

export type SiteSymmetryClassificationStatus =
  | 'confirmed'
  | 'rounding-compatible'
  | 'unresolved'
  | 'unsupported'
  | 'invalid-operations'

export interface SiteSymmetryOperation {
  id: string
  index: number
  expression: string
  rotation: number[][]
  translation: number[]
}

export interface SiteSymmetryResult {
  siteIndex: number
  siteLabel: string
  element: string
  stabilizerOrder: number
  stabilizerOperations: SiteSymmetryOperation[]
  literalStabilizerOrder: number
  classification: string | null
  classificationStatus: SiteSymmetryClassificationStatus
  classificationDetail: string
  tolerance: number
  roundingTolerance: number
  orbitSize: number | null
  depositedMultiplicity: number
  multiplicityComparison: 'matches' | 'differs' | 'not-evaluable'
  groupChecks: {
    closed: boolean
    hasIdentity: boolean
    uniqueRotationalParts: boolean
  }
}

export interface SiteSymmetryAnalysis {
  valueClass: 'calculated'
  method: string
  tolerance: number
  roundingTolerance: number
  operationCount: number
  operationsValid: boolean
  operationErrors: string[]
  sites: SiteSymmetryResult[]
}

const METHOD =
  'Calculated site stabilizer modulo integer lattice translations using operational tolerances ' +
  '1e-6 (literal) and 1e-5 (rounding-compatible), with orientation-free classification from the ' +
  'complete rotational matrix set. These operational tolerances are not uncertainty estimates.'

const IDENTITY_ROTATION = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const INVERSION_ROTATION = [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]

function determinant(rot: number[][]): number {
  return (
    rot[0][0] * (rot[1][1] * rot[2][2] - rot[1][2] * rot[2][1]) -
    rot[0][1] * (rot[1][0] * rot[2][2] - rot[1][2] * rot[2][0]) +
    rot[0][2] * (rot[1][0] * rot[2][1] - rot[1][1] * rot[2][0])
  )
}

function multiply(a: number[][], b: number[][]): number[][] {
  return a.map((row) => b[0].map((_, column) => row.reduce((sum, value, k) => sum + value * b[k][column], 0)))
}

function sameRotation(a: number[][], b: number[][]): boolean {
  return a.every((row, i) => row.every((value, j) => value === b[i][j]))
}

function elementOrder(rot: number[][]): number {
  let power = rot.map((row) => [...row])
  for (let order = 1; order <= 12; order++) {
    if (sameRotation(power, IDENTITY_ROTATION)) return order
    power = multiply(power, rot)
  }
  // Finite GL(3,Z) rotation groups have maximum element order 6. Returning a
  // sentinel outside every verified signature keeps unsupported sets unclassified.
  return 0
}

function uniqueRotations(operations: readonly SymOp[]): number[][][] {
  const rotations: number[][][] = []
  const keys = new Set<string>()
  for (const op of operations) {
    const key = op.rot.flat().join(',')
    if (!keys.has(key)) {
      keys.add(key)
      rotations.push(op.rot)
    }
  }
  return rotations
}

function signature(operations: readonly SymOp[]): string {
  const rotations = uniqueRotations(operations)
  const traces = rotations.map((r) => r[0][0] + r[1][1] + r[2][2]).sort((a, b) => a - b)
  const determinants = rotations.map((r) => Math.sign(determinant(r))).sort((a, b) => a - b)
  const orders = rotations.map(elementOrder).sort((a, b) => a - b)
  const hasInversion = rotations.some((r) => sameRotation(r, INVERSION_ROTATION))
  return [rotations.length, traces.join(','), determinants.join(','), orders.join(','), hasInversion ? 1 : 0].join('|')
}

// Statically verified from the representative International Tables settings
// listed in the task. Conjugating a group by any orientation-preserving change
// of basis preserves every component; duplicate rotational parts contribute once.
const POINT_GROUP_SIGNATURES = new Map<string, string>([
  ['1|3|1|1|0', '1'],
  ['2|-3,3|-1,1|1,2|1', '-1'],
  ['2|-1,3|1,1|1,2|0', '2'],
  ['2|1,3|-1,1|1,2|0', 'm'],
  ['4|-3,-1,1,3|-1,-1,1,1|1,2,2,2|1', '2/m'],
  ['4|-1,-1,-1,3|1,1,1,1|1,2,2,2|0', '222'],
  ['4|-1,1,1,3|-1,-1,1,1|1,2,2,2|0', 'mm2'],
  ['8|-3,-1,-1,-1,1,1,1,3|-1,-1,-1,-1,1,1,1,1|1,2,2,2,2,2,2,2|1', 'mmm'],
  ['4|-1,1,1,3|1,1,1,1|1,2,4,4|0', '4'],
  ['4|-1,-1,-1,3|-1,-1,1,1|1,2,4,4|0', '-4'],
  ['8|-3,-1,-1,-1,1,1,1,3|-1,-1,-1,-1,1,1,1,1|1,2,2,2,4,4,4,4|1', '4/m'],
  ['8|-1,-1,-1,-1,-1,1,1,3|1,1,1,1,1,1,1,1|1,2,2,2,2,2,4,4|0', '422'],
  ['8|-1,1,1,1,1,1,1,3|-1,-1,-1,-1,1,1,1,1|1,2,2,2,2,2,4,4|0', '4mm'],
  ['8|-1,-1,-1,-1,-1,1,1,3|-1,-1,-1,-1,1,1,1,1|1,2,2,2,2,2,4,4|0', '-42m'],
  ['16|-3,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,3|-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,2,2,2,2,4,4,4,4|1', '4/mmm'],
  ['3|0,0,3|1,1,1|1,3,3|0', '3'],
  ['6|-3,0,0,0,0,3|-1,-1,-1,1,1,1|1,2,3,3,6,6|1', '-3'],
  ['6|-1,-1,-1,0,0,3|1,1,1,1,1,1|1,2,2,2,3,3|0', '32'],
  ['6|0,0,1,1,1,3|-1,-1,-1,1,1,1|1,2,2,2,3,3|0', '3m'],
  ['12|-3,-1,-1,-1,0,0,0,0,1,1,1,3|-1,-1,-1,-1,-1,-1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,3,3,6,6|1', '-3m'],
  ['6|-1,0,0,2,2,3|1,1,1,1,1,1|1,2,3,3,6,6|0', '6'],
  ['6|-2,-2,0,0,1,3|-1,-1,-1,1,1,1|1,2,3,3,6,6|0', '-6'],
  ['12|-3,-2,-2,-1,0,0,0,0,1,2,2,3|-1,-1,-1,-1,-1,-1,1,1,1,1,1,1|1,2,2,2,3,3,6,6,6,6,6,6|1', '6/m'],
  ['12|-1,-1,-1,-1,-1,-1,-1,0,0,2,2,3|1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,3,3,6,6|0', '622'],
  ['12|-1,0,0,1,1,1,1,1,1,2,2,3|-1,-1,-1,-1,-1,-1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,3,3,6,6|0', '6mm'],
  ['12|-2,-2,-1,-1,-1,0,0,1,1,1,1,3|-1,-1,-1,-1,-1,-1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,3,3,6,6|0', '-6m2'],
  ['24|-3,-2,-2,-1,-1,-1,-1,-1,-1,-1,0,0,0,0,1,1,1,1,1,1,1,2,2,3|-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,3,3,6,6,6,6,6,6|1', '6/mmm'],
  ['12|-1,-1,-1,0,0,0,0,0,0,0,0,3|1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,3,3,3,3,3,3,3,3|0', '23'],
  ['24|-3,-1,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,3|-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,6,6,6,6,6,6,6,6|1', 'm-3'],
  ['24|-1,-1,-1,-1,-1,-1,-1,-1,-1,0,0,0,0,0,0,0,0,1,1,1,1,1,1,3|1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,4,4,4,4,4,4|0', '432'],
  ['24|-1,-1,-1,-1,-1,-1,-1,-1,-1,0,0,0,0,0,0,0,0,1,1,1,1,1,1,3|-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,4,4,4,4,4,4|0', '-43m'],
  ['48|-3,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,3|-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1|1,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,3,3,3,3,3,3,3,3,4,4,4,4,4,4,4,4,4,4,4,4,6,6,6,6,6,6,6,6|1', 'm-3m'],
])

export function classifySitePointGroup(operations: readonly SymOp[]): string | null {
  if (operations.length === 0) return null
  const rotations = uniqueRotations(operations)
  if (rotations.some((r) => r.length !== 3 || r.some((row) => row.length !== 3 || row.some((v) => !Number.isFinite(v))))) {
    return null
  }
  return POINT_GROUP_SIGNATURES.get(signature(operations)) ?? null
}

function groupChecks(operations: readonly SymOp[]) {
  const closure = checkClosure([...operations])
  return {
    closed: closure.closed,
    hasIdentity: closure.hasIdentity,
    uniqueRotationalParts: uniqueRotations(operations).length === operations.length,
  }
}

function validateOperations(expressions: readonly string[]): {
  operations: SymOp[]
  errors: string[]
  valid: boolean
} {
  const operations: SymOp[] = []
  const errors: string[] = []
  const keys = new Set<string>()
  expressions.forEach((expression, index) => {
    const op = parseSymop(expression)
    if (!op) {
      errors.push(`Operation ${index + 1}: cannot parse symmetry expression`)
      return
    }
    operations.push(op)
    const finite =
      op.rot.length === 3 &&
      op.rot.every((row) => row.length === 3 && row.every(Number.isFinite)) &&
      op.trans.length === 3 &&
      op.trans.every(Number.isFinite)
    if (!finite) errors.push(`Operation ${index + 1}: non-finite rotation or translation`)
    if (op.rot.some((row) => row.some((v) => !Number.isInteger(v)))) {
      errors.push(`Operation ${index + 1}: non-integer rotation entry`)
    }
    const det = determinant(op.rot)
    if (!Number.isFinite(det) || Math.abs(Math.abs(det) - 1) > 1e-9) {
      errors.push(`Operation ${index + 1}: determinant must be +1 or -1`)
    }
    const key = opKey(op)
    if (keys.has(key)) errors.push(`Operation ${index + 1}: duplicate operation modulo one`)
    keys.add(key)
  })
  if (errors.length === 0) {
    const closure = checkClosure(operations)
    if (!closure.hasIdentity) errors.push('Symmetry operations are missing the identity')
    if (!closure.closed) errors.push('Symmetry operations are not closed under composition')
  }
  return { operations, errors, valid: errors.length === 0 }
}

// Solve the overdetermined system by Gaussian elimination on the normal
// equations, choosing zero for free variables. Rank deficiency is expected for
// mirrors and rotations; inconsistency is not. All systems are only 3x3.
function solveFixedPointSystem(rows: number[][], rhs: number[]): Vec3 | null {
  const normal = Array.from({ length: 3 }, () => [0, 0, 0, 0])
  for (let r = 0; r < rows.length; r++) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) normal[i][j] += rows[r][i] * rows[r][j]
      normal[i][3] += rows[r][i] * rhs[r]
    }
  }
  const matrix = normal.map((row) => [...row])
  for (let column = 0; column < 3; column++) {
    let pivot = column
    for (let r = column + 1; r < 3; r++) {
      if (Math.abs(matrix[r][column]) > Math.abs(matrix[pivot][column])) pivot = r
    }
    if (Math.abs(matrix[pivot][column]) < 1e-10) continue
    ;[matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]]
    const divisor = matrix[column][column]
    for (let j = column; j < 4; j++) matrix[column][j] /= divisor
    for (let r = 0; r < 3; r++) {
      if (r === column) continue
      const factor = matrix[r][column]
      for (let j = column; j < 4; j++) matrix[r][j] -= factor * matrix[column][j]
    }
  }
  const y: Vec3 = [0, 0, 0]
  for (let r = 0; r < 3; r++) {
    let pivot = -1
    for (let c = 0; c < 3; c++) if (Math.abs(matrix[r][c]) > 1e-10) pivot = c
    if (pivot === -1) {
      if (Math.abs(matrix[r][3]) > 1e-8) return null
    } else {
      y[pivot] = matrix[r][3]
    }
  }
  for (let r = 0; r < rows.length; r++) {
    const residual = rows[r].reduce((sum, value, c) => sum + value * y[c], 0) - rhs[r]
    if (Math.abs(residual) > 1e-8) return null
  }
  return y
}

function hasCommonFixedPoint(operations: readonly SymOp[], deposited: Vec3): boolean {
  const rows: number[][] = []
  const rhs: number[] = []
  for (const op of operations) {
    const equation: number[] = [0, 0, 0]
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) equation[r] += op.rot[r][c] * deposited[c]
      equation[r] += op.trans[r] - deposited[r]
      // Independently round each operation's fixed-point integer vector.
      const integer = Math.round(equation[r])
      rows.push(op.rot[r].map((value, c) => value - (r === c ? 1 : 0)))
      rhs.push(integer - op.trans[r])
    }
  }
  const y = solveFixedPointSystem(rows, rhs)
  if (!y || !fracClose(y, deposited, SITE_SYMMETRY_ROUNDING_TOLERANCE)) return false
  return operations.every((op) => fracClose(applySymop(op, y), y, 1e-8))
}

function sourceOperations(operations: readonly SymOp[], expressions: readonly string[], indices: readonly number[]): SiteSymmetryOperation[] {
  return indices.map((index) => {
    const op = operations[index]
    return {
      id: `op${index + 1}:${opKey(op)}`,
      index,
      expression: expressions[index],
      rotation: op.rot.map((row) => [...row]),
      translation: [...op.trans],
    }
  })
}

function emptyResult(site: StructureData['sites'][number], siteIndex: number): SiteSymmetryResult {
  return {
    siteIndex,
    siteLabel: site.label,
    element: site.element,
    stabilizerOrder: 0,
    stabilizerOperations: [],
    literalStabilizerOrder: 0,
    classification: null,
    classificationStatus: 'invalid-operations',
    classificationDetail: 'Site symmetry was not evaluated because the supplied operation set is invalid.',
    tolerance: SITE_SYMMETRY_TOLERANCE,
    roundingTolerance: SITE_SYMMETRY_ROUNDING_TOLERANCE,
    orbitSize: null,
    depositedMultiplicity: site.multiplicity,
    multiplicityComparison: 'not-evaluable',
    groupChecks: { closed: false, hasIdentity: false, uniqueRotationalParts: false },
  }
}

export function analyzeSiteSymmetry(structure: StructureData): SiteSymmetryAnalysis {
  const expressions = structure.symmetryOperations
  const validation = validateOperations(expressions)
  const analysis: SiteSymmetryAnalysis = {
    valueClass: 'calculated',
    method: METHOD,
    tolerance: SITE_SYMMETRY_TOLERANCE,
    roundingTolerance: SITE_SYMMETRY_ROUNDING_TOLERANCE,
    operationCount: expressions.length,
    operationsValid: validation.valid,
    operationErrors: validation.errors,
    sites: [],
  }
  if (!validation.valid) {
    analysis.sites = structure.sites.map(emptyResult)
    return analysis
  }

  analysis.sites = structure.sites.map((site, siteIndex) => {
    const deposited = site.fract as Vec3
    const literalIndices: number[] = []
    const roundedIndices: number[] = []
    validation.operations.forEach((op, index) => {
      if (fracClose(applySymop(op, deposited), deposited, SITE_SYMMETRY_TOLERANCE)) literalIndices.push(index)
      if (fracClose(applySymop(op, deposited), deposited, SITE_SYMMETRY_ROUNDING_TOLERANCE)) roundedIndices.push(index)
    })
    const literalOps = literalIndices.map((index) => validation.operations[index])
    const literalChecks = groupChecks(literalOps)
    const literalClassification = classifySitePointGroup(literalOps)
    let selectedIndices = literalIndices
    let selectedOps = literalOps
    let checks = literalChecks
    let classification = literalClassification
    let status: SiteSymmetryClassificationStatus = 'confirmed'
    let tolerance = SITE_SYMMETRY_TOLERANCE
    let detail = 'Literal stabilizer confirmed at 1e-6 modulo integer lattice translations.'

    const roundedOps = roundedIndices.map((index) => validation.operations[index])
    const roundedChecks = groupChecks(roundedOps)
    const roundedClassification = classifySitePointGroup(roundedOps)
    if (
      roundedOps.length > literalOps.length &&
      roundedChecks.closed &&
      roundedChecks.hasIdentity &&
      roundedChecks.uniqueRotationalParts &&
      roundedClassification !== null &&
      hasCommonFixedPoint(roundedOps, deposited)
    ) {
      selectedIndices = roundedIndices
      selectedOps = roundedOps
      checks = roundedChecks
      classification = roundedClassification
      status = 'rounding-compatible'
      tolerance = SITE_SYMMETRY_ROUNDING_TOLERANCE
      detail =
        `Selected a ${selectedOps.length}-operation rounding-compatible stabilizer at 1e-5; ` +
        `the literal 1e-6 stabilizer has order ${literalOps.length}. A common fixed point was verified.`
    } else {
      const checksPass = checks.closed && checks.hasIdentity && checks.uniqueRotationalParts
      if (!checksPass) {
        status = 'unresolved'
        detail = 'The literal stabilizer failed closure, identity, or unique-rotation group checks.'
      } else if (classification === null) {
        status = 'unsupported'
        detail = 'The literal stabilizer passed group checks but has no verified 32-point-group signature.'
      } else if (roundedOps.length > literalOps.length) {
        detail =
          `Retained the literal 1e-6 stabilizer; the larger 1e-5 candidate failed ` +
          'group, classification, or common-fixed-point checks.'
      }
    }

    const order = selectedOps.length
    const ratio = order > 0 ? analysis.operationCount / order : NaN
    const orbitSize = Number.isInteger(ratio) ? ratio : null
    const multiplicityComparison =
      orbitSize === null || !Number.isFinite(site.multiplicity) || site.multiplicity <= 0
        ? 'not-evaluable'
        : orbitSize === site.multiplicity
          ? 'matches'
          : 'differs'

    return {
      siteIndex,
      siteLabel: site.label,
      element: site.element,
      stabilizerOrder: order,
      stabilizerOperations: sourceOperations(validation.operations, expressions, selectedIndices),
      literalStabilizerOrder: literalOps.length,
      classification,
      classificationStatus: status,
      classificationDetail: detail,
      tolerance,
      roundingTolerance: SITE_SYMMETRY_ROUNDING_TOLERANCE,
      orbitSize,
      depositedMultiplicity: site.multiplicity,
      multiplicityComparison,
      groupChecks: checks,
    }
  })
  return analysis
}
