import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { ValidationReport } from '../types/mineral'
import { parseCif, PARSER_TOLERANCES } from './cif'
import { CONSISTENCY_TOLERANCES } from './validate'
import { classifyMessage } from './validateCodes'
import {
  APP_VERSION,
  ELEMENT_TABLE_VERSION,
  SPACE_GROUP_LIB_VERSION,
  VALIDATION_TOLERANCES,
  VALIDATOR_ID,
  VALIDATOR_VERSION,
  buildValidationRun,
  projectValidationReport,
} from './validationRun'

const SHA = 'a'.repeat(64)

const REPORT: ValidationReport = {
  errors: ['Cell contents for O (6.000) disagree with Z×formula (8.000); difference 2.000 (25.0%).'],
  warnings: [
    'Hydrogen appears in the chemical formula but no H sites were located; hydrogen positions are unrefined.',
    'Short contact Si1–O1: 1.201 Å (<0.8× sum of covalent radii 1.352 Å).',
  ],
  info: ['No reported density; density cross-check skipped.', '16 symmetry operations applied.'],
}

function build(report: ValidationReport = REPORT) {
  return buildValidationRun({ structureId: 'st-1', inputSha256: SHA, report })
}

const dir = join(__dirname, '__fixtures__/cif')
const realFixtures = readdirSync(dir).filter((f) => f.endsWith('.cif'))
const syntheticFixtures = readdirSync(join(dir, 'synthetic')).map((f) => `synthetic/${f}`)

describe('frozen tolerance snapshot', () => {
  it('is exactly the thresholds the parser and the consistency validator use', () => {
    expect(VALIDATION_TOLERANCES).toEqual({
      ...PARSER_TOLERANCES,
      ...CONSISTENCY_TOLERANCES,
      density_uses_reported_su: false,
    })
  })

  it('records honestly that reported standard uncertainties are not used', () => {
    expect(VALIDATION_TOLERANCES.density_uses_reported_su).toBe(false)
  })

  it('is frozen into every run', () => {
    expect(build().tolerances).toEqual(VALIDATION_TOLERANCES)
  })
})

describe('run identity and provenance', () => {
  it('records the structure and the exact input hash it was given', () => {
    const run = build()
    expect(run.structureId).toBe('st-1')
    expect(run.inputSha256).toBe(SHA)
  })

  it('populates every version field needed to reproduce the result', () => {
    const run = build()
    expect(run.validatorId).toBe(VALIDATOR_ID)
    for (const value of [
      run.validatorId,
      run.validatorVersion,
      run.appVersion,
      run.spaceGroupLibVersion,
      run.elementTableVersion,
    ]) {
      expect(typeof value).toBe('string')
      expect(value.length).toBeGreaterThan(0)
    }
    expect(run.validatorVersion).toBe(VALIDATOR_VERSION)
    expect(run.appVersion).toBe(APP_VERSION)
    expect(run.elementTableVersion).toBe(ELEMENT_TABLE_VERSION)
  })

  it('records the version of the space-group library actually installed', () => {
    const installed = JSON.parse(
      readFileSync(join(__dirname, '../../node_modules/@chemistry/space-groups/package.json'), 'utf8'),
    ) as { version: string }
    expect(SPACE_GROUP_LIB_VERSION).toBe(installed.version)
  })

  it('gives two runs on the same structure different identifiers', () => {
    expect(build().runId).not.toBe(build().runId)
  })

  it('stamps a valid ISO timestamp by default', () => {
    const run = build()
    expect(Number.isNaN(Date.parse(run.ranAt))).toBe(false)
    expect(new Date(run.ranAt).toISOString()).toBe(run.ranAt)
  })

  it('honours an explicit timestamp so a run can be replayed deterministically', () => {
    const run = buildValidationRun({
      structureId: 'st-1',
      inputSha256: SHA,
      report: REPORT,
      ranAt: '2026-11-13T09:00:00.000Z',
    })
    expect(run.ranAt).toBe('2026-11-13T09:00:00.000Z')
  })
})

describe('status and counts', () => {
  it('fails when the report contains any error', () => {
    const run = build()
    expect(run.status).toBe('fail')
    expect(run.errorCount).toBe(1)
    expect(run.warningCount).toBe(2)
    expect(run.infoCount).toBe(2)
  })

  it('passes when the report has warnings and info but no errors', () => {
    const run = build({ errors: [], warnings: REPORT.warnings, info: REPORT.info })
    expect(run.status).toBe('pass')
    expect(run.errorCount).toBe(0)
    expect(run.warningCount).toBe(2)
  })

  it('passes when the validator ran and found nothing', () => {
    const run = build({ errors: [], warnings: [], info: [] })
    expect(run.status).toBe('pass')
    expect(run.findings).toEqual([])
  })
})

describe('findings', () => {
  it('keeps every message, with its severity and its original order', () => {
    const run = build()
    expect(run.findings.length).toBe(5)
    expect(run.findings.filter((f) => f.severity === 'error').map((f) => f.message)).toEqual(REPORT.errors)
    expect(run.findings.filter((f) => f.severity === 'warning').map((f) => f.message)).toEqual(REPORT.warnings)
    expect(run.findings.filter((f) => f.severity === 'info').map((f) => f.message)).toEqual(REPORT.info)
  })

  it('numbers ordinals from zero within each severity', () => {
    const run = build()
    expect(run.findings.map((f) => [f.severity, f.ordinal])).toEqual([
      ['error', 0],
      ['warning', 0],
      ['warning', 1],
      ['info', 0],
      ['info', 1],
    ])
  })

  it('attaches the stable rule code alongside the unchanged message', () => {
    const run = build()
    expect(run.findings.map((f) => f.code)).toEqual([
      'CELL_CONTENTS_MISMATCH',
      'H_UNLOCATED',
      'SHORT_CONTACT',
      'DENSITY_SKIPPED',
      'SYMOP_APPLIED',
    ])
    for (const finding of run.findings) {
      expect(finding.code).toBe(classifyMessage(finding.message))
    }
  })
})

describe('projection back to ValidationReport', () => {
  it('reproduces the source report exactly', () => {
    expect(projectValidationReport(build())).toEqual(REPORT)
  })

  it('reproduces the report of every real corpus fixture', () => {
    expect(realFixtures.length).toBe(14)
    for (const file of realFixtures) {
      const report = parseCif(readFileSync(join(dir, file), 'utf8'), file).report
      const run = buildValidationRun({ structureId: file, inputSha256: SHA, report })
      expect(projectValidationReport(run)).toEqual(report)
    }
  })

  it('reproduces the report of every synthetic fixture', () => {
    expect(syntheticFixtures.length).toBe(11)
    for (const file of syntheticFixtures) {
      const report = parseCif(readFileSync(join(dir, file), 'utf8'), file).report
      const run = buildValidationRun({ structureId: file, inputSha256: SHA, report })
      expect(projectValidationReport(run)).toEqual(report)
    }
  })

  it('keeps every synthetic inconsistent fixture failing with the same errors', () => {
    for (const file of syntheticFixtures) {
      const report = parseCif(readFileSync(join(dir, file), 'utf8'), file).report
      const run = buildValidationRun({ structureId: file, inputSha256: SHA, report })
      expect(report.errors.length).toBeGreaterThan(0)
      expect(run.status).toBe('fail')
      expect(run.errorCount).toBe(report.errors.length)
      expect(projectValidationReport(run).errors).toEqual(report.errors)
    }
  })
})