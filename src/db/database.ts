import { DatabaseSync } from 'node:sqlite'
import { sha256Hex } from '../lib/provenance'
import { MIGRATIONS } from './schema'

export interface Database {
  readonly raw: DatabaseSync
  readonly schemaVersion: number
  transaction<T>(fn: () => T): T
  close(): void
}

// The ledger is infrastructure, not scientific schema: it must exist before any
// migration can record itself, so it is bootstrapped outside the migration list.
const LEDGER_SQL = `
CREATE TABLE IF NOT EXISTS schema_migration (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  checksum TEXT NOT NULL
) STRICT
`

function transactionFactory(raw: DatabaseSync): <T>(fn: () => T) => T {
  let depth = 0
  return <T>(fn: () => T): T => {
    const outermost = depth === 0
    const savepoint = `mv_sp_${depth}`
    raw.exec(outermost ? 'BEGIN' : `SAVEPOINT ${savepoint}`)
    depth += 1
    try {
      const result = fn()
      depth -= 1
      raw.exec(outermost ? 'COMMIT' : `RELEASE SAVEPOINT ${savepoint}`)
      return result
    } catch (error) {
      depth -= 1
      raw.exec(
        outermost ? 'ROLLBACK' : `ROLLBACK TO SAVEPOINT ${savepoint}; RELEASE SAVEPOINT ${savepoint}`,
      )
      throw error
    }
  }
}

async function applyMigrations(raw: DatabaseSync): Promise<number> {
  const checksums = new Map<number, string>()
  for (const migration of MIGRATIONS) {
    checksums.set(migration.version, await sha256Hex(migration.sql))
  }

  const applied = raw
    .prepare('SELECT version, checksum FROM schema_migration ORDER BY version')
    .all() as { version: number; checksum: string }[]
  const known = new Map(MIGRATIONS.map((m) => [m.version, m]))

  for (const row of applied) {
    const migration = known.get(row.version)
    if (!migration) {
      throw new Error(
        `Database schema version ${row.version} is not known to this build; refusing to open a newer database.`,
      )
    }
    if (checksums.get(row.version) !== row.checksum) {
      throw new Error(
        `Migration ${row.version} (${migration.name}) checksum mismatch: the recorded schema does not match this build.`,
      )
    }
  }

  const appliedVersions = new Set(applied.map((r) => r.version))
  const transaction = transactionFactory(raw)
  let latest = 0
  for (const migration of MIGRATIONS) {
    latest = migration.version
    if (appliedVersions.has(migration.version)) continue
    const checksum = checksums.get(migration.version)!
    transaction(() => {
      raw.exec(migration.sql)
      raw
        .prepare('INSERT INTO schema_migration (version, name, applied_at, checksum) VALUES (?, ?, ?, ?)')
        .run(migration.version, migration.name, new Date().toISOString(), checksum)
    })
  }

  raw.exec(`PRAGMA user_version = ${latest}`)
  return latest
}

export async function openDatabase(path: string): Promise<Database> {
  const raw = new DatabaseSync(path)
  try {
    raw.exec('PRAGMA foreign_keys = ON')
    raw.exec(LEDGER_SQL)
    const schemaVersion = await applyMigrations(raw)
    return { raw, schemaVersion, transaction: transactionFactory(raw), close: () => raw.close() }
  } catch (error) {
    raw.close()
    throw error
  }
}