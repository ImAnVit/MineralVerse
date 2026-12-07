import type { ValidationReport } from '../types/mineral'
import { PARSER_TOLERANCES } from './cif'
import { CONSISTENCY_TOLERANCES } from './validate'
import { classifyMessage } from './validateCodes'
import pkg from '../../package.json'

export const VALIDATOR_ID = 'mineralverse.cif.consistency'

// First versioned ruleset: the P0 checks, now carrying a frozen tolerance
// snapshot and stable codes. Bump when a threshold, a check or a message changes.
export const VALIDATOR_VERSION = '1.0.0'

export const APP_VERSION = pkg.version

// Pinned deliberately: symmetry expansion depends on this library, so a silent
// upgrade would make stored runs unreproducible. A guard test compares it with
// the installed package.
export const SPACE_GROUP_LIB_VERSION = '3.6.13'

// Provenance of the mass/radius data, per the sources recorded in chemistry.ts:
// IUPAC/CIAAW 2021 atomic weights, Cordero 2008 covalent radii, Bondi 1964 vdW.
export const ELEMENT_TABLE_VERSION = 'iupac2021-cordero2008-bondi1964'

// Not `as const`: the literal types widen to number/boolean so a historical
// snapshot read back from the database is representable by the same type.
export const VALIDATION_TOLERANCES = {
  ...PARSER_TOLERANCES,
  ...CONSISTENCY_TOLERANCES,
  // Recorded honestly: the density check compares against the reported value
  // without propagating its standard uncertainty (architecture §A.3.2).
  density_uses_reported_su: false,
}

export type ValidationTolerances = typeof VALIDATION_TOLERANCES
export type ValidationSeverity = 'error' | 'warning' | 'info'
export type ValidationStatus = 'pass' | 'fail' | 'error' | 'skipped'

export interface ValidationFinding {
  ordinal: number
  severity: ValidationSeverity
  code: string
  message: string
}

export interface ValidationRunRecord {
  runId: string
  structureId: string
  validatorId: string
  validatorVersion: string
  appVersion: string
  spaceGroupLibVersion: string
  elementTableVersion: string
  ranAt: string
  inputSha256: string
  tolerances: ValidationTolerances
  status: ValidationStatus
  errorCount: number
  warningCount: number
  infoCount: number
  findings: ValidationFinding[]
}

export interface BuildRunInput {
  structureId: string
  inputSha256: string
  report: ValidationReport
  ranAt?: string
}

export function buildValidationRun(input: BuildRunInput): ValidationRunRecord {
  const { report } = input
  const findings: ValidationFinding[] = []
  const bySeverity: [ValidationSeverity, string[]][] = [
    ['error', report.errors],
    ['warning', report.warnings],
    ['info', report.info],
  ]
  for (const [severity, messages] of bySeverity) {
    messages.forEach((message, ordinal) => {
      findings.push({ ordinal, severity, code: classifyMessage(message), message })
    })
  }

  return {
    runId: crypto.randomUUID(),
    structureId: input.structureId,
    validatorId: VALIDATOR_ID,
    validatorVersion: VALIDATOR_VERSION,
    appVersion: APP_VERSION,
    spaceGroupLibVersion: SPACE_GROUP_LIB_VERSION,
    elementTableVersion: ELEMENT_TABLE_VERSION,
    ranAt: input.ranAt ?? new Date().toISOString(),
    inputSha256: input.inputSha256,
    tolerances: { ...VALIDATION_TOLERANCES },
    status: report.errors.length > 0 ? 'fail' : 'pass',
    errorCount: report.errors.length,
    warningCount: report.warnings.length,
    infoCount: report.info.length,
    findings,
  }
}

export function projectValidationReport(run: ValidationRunRecord): ValidationReport {
  const report: ValidationReport = { errors: [], warnings: [], info: [] }
  const ordered = [...run.findings].sort((a, b) => a.ordinal - b.ordinal)
  for (const finding of ordered) {
    if (finding.severity === 'error') report.errors.push(finding.message)
    else if (finding.severity === 'warning') report.warnings.push(finding.message)
    else report.info.push(finding.message)
  }
  return report
}