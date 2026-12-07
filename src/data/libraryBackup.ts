import type { MineralRecord, StructureData } from '../types/mineral'
import { APP_VERSION, SPACE_GROUP_LIB_VERSION, VALIDATOR_VERSION } from '../lib/validationRun'
import { parseCif } from '../lib/cif'
import { sha256Hex } from '../lib/provenance'
import { classifyRecord } from '../state/persistGuard'

export const BACKUP_FORMAT = 'mineralverse-library-backup'
export const BACKUP_VERSION = 1

export interface LibraryBackup {
  format: typeof BACKUP_FORMAT
  backupVersion: typeof BACKUP_VERSION
  schemaVersion: '1.0.0'
  exportedAt: string
  appVersion: string
  validatorVersion: string
  spaceGroupLibVersion: string
  recordCount: number
  records: MineralRecord[]
}

export interface BackupParseResult {
  backup: LibraryBackup | null
  errors: string[]
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function buildLibraryBackup(records: MineralRecord[], exportedAt: string): LibraryBackup {
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    schemaVersion: '1.0.0',
    exportedAt,
    appVersion: APP_VERSION,
    validatorVersion: VALIDATOR_VERSION,
    spaceGroupLibVersion: SPACE_GROUP_LIB_VERSION,
    recordCount: records.length,
    records,
  }
}

// Forward-only, mirroring persistGuard's envelope-version refusal: a newer
// backup is rejected outright rather than partially interpreted.
export function parseLibraryBackup(text: string): BackupParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { backup: null, errors: [`Backup is not valid JSON: ${(error as Error).message}`] }
  }
  if (!isObject(raw)) return { backup: null, errors: ['Backup must be a JSON object.'] }

  const errors: string[] = []
  if (raw.format !== BACKUP_FORMAT) {
    errors.push(`format ${JSON.stringify(raw.format)} is not "${BACKUP_FORMAT}".`)
  }
  if (raw.backupVersion !== BACKUP_VERSION) {
    errors.push(
      `backupVersion ${JSON.stringify(raw.backupVersion)} is not supported; this build reads ${BACKUP_VERSION}.`,
    )
  }
  if (raw.schemaVersion !== '1.0.0') {
    errors.push(`schemaVersion ${JSON.stringify(raw.schemaVersion)} is not supported; this build reads "1.0.0".`)
  }
  if (typeof raw.exportedAt !== 'string' || raw.exportedAt.length === 0) {
    errors.push('exportedAt must be a non-empty string.')
  }
  if (!Array.isArray(raw.records)) {
    errors.push('records must be an array.')
  } else if (raw.recordCount !== raw.records.length) {
    errors.push(
      `recordCount ${JSON.stringify(raw.recordCount)} does not match ${raw.records.length} records; the backup may be truncated.`,
    )
  }
  if (errors.length > 0) return { backup: null, errors }
  return { backup: raw as unknown as LibraryBackup, errors: [] }
}

export type RestoreOutcome = 'restored' | 'existing' | 'rejected' | 'conflict'

export interface RestoreEntry {
  index: number
  id: string | null
  outcome: RestoreOutcome
  code: string
  reason: string
}

export interface RestorePlan {
  entries: RestoreEntry[]
  accepted: MineralRecord[]
}

// Everything the parser derives from rawCif. Provenance is deliberately excluded:
// it is carried by the backup, not re-derived, so that ids and dates survive.
const DERIVED_FIELDS: (keyof StructureData)[] = [
  'lattice', 'volume', 'z', 'spaceGroupName', 'spaceGroupNumber', 'crystalSystem',
  'symmetryOperations', 'sites', 'atoms', 'densityDiffraction', 'densityMeasured',
  'conditions', 'validation',
]

// `undefined` and an absent key both mean "no value recorded": parseCif writes
// explicit undefined for absent provenance fields while JSON drops them. Treating
// them as different would report a false conflict when a backup is restored over
// the library it was exported from.
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((v, i) => deepEqual(v, b[i]))
  }
  if (isObject(a) && isObject(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!deepEqual(a[key], b[key])) return false
    }
    return true
  }
  return false
}

export async function planRestore(
  backup: LibraryBackup,
  existing: MineralRecord[],
): Promise<RestorePlan> {
  const entries: RestoreEntry[] = []
  const accepted: MineralRecord[] = []
  const byId = new Map(existing.map((r) => [r.id, r]))
  const seen = new Set<string>()

  for (const [index, raw] of backup.records.entries()) {
    const id = isObject(raw) && typeof raw.id === 'string' ? raw.id : null
    const reject = (code: string, reason: string): void => {
      entries.push({ index, id, outcome: 'rejected', code, reason })
    }

    const check = classifyRecord(raw)
    if (!check.record) {
      reject(
        check.category === 'unsupported-version' ? 'record-unsupported-version' : 'record-malformed',
        check.problems.join('; '),
      )
      continue
    }
    const record = check.record

    if (record.bundled) {
      reject('record-bundled-flag', 'Bundled reference records ship with the application and are not restored into the imported library.')
      continue
    }
    if (seen.has(record.id)) {
      reject('record-duplicate-id', `The backup lists id ${record.id} more than once; only the first occurrence was considered.`)
      continue
    }
    seen.add(record.id)

    const claimed = record.structure.provenance.sha256
    if (typeof claimed === 'string' && claimed.length > 0) {
      const actual = await sha256Hex(record.structure.rawCif)
      if (actual !== claimed) {
        reject('record-cif-checksum', `rawCif hashes to ${actual}, but provenance.sha256 records ${claimed}.`)
        continue
      }
    }

    const parsed = parseCif(record.structure.rawCif, record.structure.provenance.fileName ?? record.id)
    const structure = parsed.structure
    if (!structure) {
      reject('record-cif-unparseable', parsed.report.errors.join('; '))
      continue
    }
    const differing = DERIVED_FIELDS.filter((f) => !deepEqual(structure[f], record.structure[f]))
    if (differing.length > 0) {
      reject('record-scientific-mismatch', `Re-parsing the stored CIF disagrees with the backup for: ${differing.join(', ')}.`)
      continue
    }

    const prior = byId.get(record.id)
    if (prior) {
      if (deepEqual(prior, record)) {
        entries.push({ index, id: record.id, outcome: 'existing', code: 'record-identical', reason: 'Already in the library with identical content.' })
      } else {
        entries.push({ index, id: record.id, outcome: 'conflict', code: 'record-id-conflict', reason: 'The library already holds this id with different content; the existing record was kept unchanged.' })
      }
      continue
    }

    accepted.push(record)
    entries.push({
      index,
      id: record.id,
      outcome: 'restored',
      code: check.category === 'recoverable' ? 'record-unknown-fields' : 'record-restored',
      reason: check.problems.join('; '),
    })
  }

  return { entries, accepted }
}