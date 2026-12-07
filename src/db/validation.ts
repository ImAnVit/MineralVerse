import type {
  ValidationFinding,
  ValidationRunRecord,
  ValidationSeverity,
  ValidationStatus,
  ValidationTolerances,
} from '../lib/validationRun'
import type { Database } from './database'

export interface ValidationRepository {
  createRun(run: ValidationRunRecord): void
  getRun(runId: string): ValidationRunRecord | null
  listRuns(structureId: string): ValidationRunRecord[]
  getLatestRun(structureId: string): ValidationRunRecord | null
}

interface RunRow {
  run_id: string
  structure_id: string
  validator_id: string
  validator_version: string
  app_version: string
  space_group_lib_version: string
  element_table_version: string
  ran_at: string
  input_sha256: string
  tolerances_json: string
  status: string
  error_count: number
  warning_count: number
  info_count: number
}

interface MessageRow {
  run_id: string
  ordinal: number
  severity: string
  code: string
  message: string
}

const SEVERITY_RANK: Record<ValidationSeverity, number> = { error: 0, warning: 1, info: 2 }

const MESSAGE_COLUMNS = 'run_id, ordinal, severity, code, message'

function toFindings(rows: MessageRow[]): ValidationFinding[] {
  return rows
    .map((row) => ({
      ordinal: row.ordinal,
      severity: row.severity as ValidationSeverity,
      code: row.code,
      message: row.message,
    }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.ordinal - b.ordinal)
}

function toRun(row: RunRow, findings: ValidationFinding[]): ValidationRunRecord {
  return {
    runId: row.run_id,
    structureId: row.structure_id,
    validatorId: row.validator_id,
    validatorVersion: row.validator_version,
    appVersion: row.app_version,
    spaceGroupLibVersion: row.space_group_lib_version,
    elementTableVersion: row.element_table_version,
    ranAt: row.ran_at,
    inputSha256: row.input_sha256,
    tolerances: JSON.parse(row.tolerances_json) as ValidationTolerances,
    status: row.status as ValidationStatus,
    errorCount: row.error_count,
    warningCount: row.warning_count,
    infoCount: row.info_count,
    findings,
  }
}

export function createValidationRepository(db: Database): ValidationRepository {
  const raw = db.raw

  const insertRun = raw.prepare(
    `INSERT INTO validation_run (
       run_id, structure_id, validator_id, validator_version, app_version,
       space_group_lib_version, element_table_version, ran_at, input_sha256,
       tolerances_json, status, error_count, warning_count, info_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertMessage = raw.prepare(
    `INSERT INTO validation_message (message_id, run_id, ordinal, severity, code, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )

  const selectRun = raw.prepare('SELECT * FROM validation_run WHERE run_id = ?')
  const selectRuns = raw.prepare(
    'SELECT * FROM validation_run WHERE structure_id = ? ORDER BY ran_at DESC, rowid DESC',
  )
  const selectLatestRun = raw.prepare(
    'SELECT * FROM validation_run WHERE structure_id = ? ORDER BY ran_at DESC, rowid DESC LIMIT 1',
  )
  const selectMessages = raw.prepare(
    `SELECT ${MESSAGE_COLUMNS} FROM validation_message WHERE run_id = ?`,
  )
  const selectStructureMessages = raw.prepare(
    `SELECT m.run_id, m.ordinal, m.severity, m.code, m.message
     FROM validation_message m
     JOIN validation_run r ON r.run_id = m.run_id
     WHERE r.structure_id = ?`,
  )

  function messagesFor(runId: string): ValidationFinding[] {
    return toFindings(selectMessages.all(runId) as unknown as MessageRow[])
  }

  return {
    createRun(run: ValidationRunRecord): void {
      db.transaction(() => {
        insertRun.run(
          run.runId,
          run.structureId,
          run.validatorId,
          run.validatorVersion,
          run.appVersion,
          run.spaceGroupLibVersion,
          run.elementTableVersion,
          run.ranAt,
          run.inputSha256,
          JSON.stringify(run.tolerances),
          run.status,
          run.errorCount,
          run.warningCount,
          run.infoCount,
        )
        for (const finding of run.findings) {
          insertMessage.run(
            crypto.randomUUID(),
            run.runId,
            finding.ordinal,
            finding.severity,
            finding.code,
            finding.message,
          )
        }
      })
    },

    getRun(runId: string): ValidationRunRecord | null {
      const row = selectRun.get(runId) as unknown as RunRow | undefined
      if (!row) return null
      return toRun(row, messagesFor(runId))
    },

    listRuns(structureId: string): ValidationRunRecord[] {
      const rows = selectRuns.all(structureId) as unknown as RunRow[]
      if (rows.length === 0) return []
      const messages = selectStructureMessages.all(structureId) as unknown as MessageRow[]
      const byRun = new Map<string, MessageRow[]>()
      for (const message of messages) {
        const bucket = byRun.get(message.run_id)
        if (bucket) bucket.push(message)
        else byRun.set(message.run_id, [message])
      }
      return rows.map((row) => toRun(row, toFindings(byRun.get(row.run_id) ?? [])))
    },

    getLatestRun(structureId: string): ValidationRunRecord | null {
      const row = selectLatestRun.get(structureId) as unknown as RunRow | undefined
      if (!row) return null
      return toRun(row, messagesFor(row.run_id))
    },
  }
}