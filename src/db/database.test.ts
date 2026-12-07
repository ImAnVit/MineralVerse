import { afterEach, describe, expect, it } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sha256Hex } from '../lib/provenance'
import { openDatabase, type Database } from './database'
import { MIGRATIONS } from './schema'

const SHA_A = 'a'.repeat(64)
const SHA_B = 'b'.repeat(64)

const dirs: string[] = []
const open: Database[] = []

function tempPath(): string {
  const dir = mkdtempSync(join(tmpdir(), 'mv-db-'))
  dirs.push(dir)
  return join(dir, 'test.sqlite')
}

async function memory(): Promise<Database> {
  const db = await openDatabase(':memory:')
  open.push(db)
  return db
}

afterEach(() => {
  for (const db of open.splice(0)) db.close()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function addSourceFile(db: Database, sha256 = SHA_A): void {
  db.raw
    .prepare(
      `INSERT INTO source_file (sha256, storage_key, media_type, format, byte_size)
       VALUES (?, ?, 'chemical/x-cif', 'cif', 100)`,
    )
    .run(sha256, sha256)
}

function addStructure(db: Database, id = 'st-1', sha256 = SHA_A): void {
  db.raw
    .prepare(
      `INSERT INTO crystal_structure (
         structure_id, source_file_sha256, space_group_hm, crystal_system,
         a, b, c, alpha, beta, gamma, symmetry_operations,
         provenance_kind, provenance_source, derivation_version)
       VALUES (?, ?, 'P 1', 'triclinic', 5, 5, 5, 90, 90, 90, '["x,y,z"]',
               'experimental', 'CIF · test', 'test-1')`,
    )
    .run(id, sha256)
}

function addSite(db: Database, structureId = 'st-1', ordinal = 0): void {
  db.raw
    .prepare(
      `INSERT INTO structure_site (structure_id, ordinal, label, element,
         fract_x, fract_y, fract_z, occupancy)
       VALUES (?, ?, 'Si1', 'Si', 0, 0, 0, 1)`,
    )
    .run(structureId, ordinal)
}

describe('schema creation from a clean database', () => {
  it('creates every table in the current schema', async () => {
    const db = await memory()
    const names = db.raw
      .prepare(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)
      .all()
      .map((r) => (r as { name: string }).name)
    expect(names).toEqual([
      'assertion',
      'assertion_evidence',
      'crystal_structure',
      'mineral_species',
      'reference',
      'schema_migration',
      'source_file',
      'species_relation',
      'specimen',
      'structure_site',
      'validation_message',
      'validation_run',
    ])
  })

  it('declares every scientific table STRICT', async () => {
    const db = await memory()
    const rows = db.raw
      .prepare(`SELECT name, sql FROM sqlite_master WHERE type='table' AND name != 'schema_migration'`)
      .all() as { name: string; sql: string }[]
    expect(rows.length).toBe(11)
    for (const row of rows) expect(row.sql.trim().endsWith('STRICT')).toBe(true)
  })

  it('turns foreign_keys ON', async () => {
    const db = await memory()
    expect(db.raw.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 })
  })
})

describe('migration ledger and versioning', () => {
  it('records the schema version in PRAGMA user_version', async () => {
    const db = await memory()
    const latest = MIGRATIONS[MIGRATIONS.length - 1].version
    expect(db.schemaVersion).toBe(latest)
    expect(db.raw.prepare('PRAGMA user_version').get()).toEqual({ user_version: latest })
  })

  it('records version, name, checksum and applied_at for each migration', async () => {
    const db = await memory()
    const rows = db.raw
      .prepare('SELECT version, name, checksum, applied_at FROM schema_migration ORDER BY version')
      .all() as { version: number; name: string; checksum: string; applied_at: string }[]
    expect(rows.length).toBe(MIGRATIONS.length)
    for (const [i, row] of rows.entries()) {
      expect(row.version).toBe(MIGRATIONS[i].version)
      expect(row.name).toBe(MIGRATIONS[i].name)
      expect(row.checksum).toMatch(/^[0-9a-f]{64}$/)
      expect(Number.isNaN(Date.parse(row.applied_at))).toBe(false)
    }
  })

  it('re-opening the same file is a no-op', async () => {
    const path = tempPath()
    const first = await openDatabase(path)
    const before = first.raw.prepare('SELECT * FROM schema_migration ORDER BY version').all()
    first.close()

    const second = await openDatabase(path)
    open.push(second)
    const after = second.raw.prepare('SELECT * FROM schema_migration ORDER BY version').all()
    expect(after).toEqual(before)
    expect(second.schemaVersion).toBe(first.schemaVersion)
  })

  it('rejects a ledger whose checksum no longer matches the migration SQL', async () => {
    const path = tempPath()
    const first = await openDatabase(path)
    first.raw.prepare('UPDATE schema_migration SET checksum = ? WHERE version = 1').run('f'.repeat(64))
    first.close()
    await expect(openDatabase(path)).rejects.toThrow(/checksum/i)
  })

  it('rejects a database recorded at a version this build does not know', async () => {
    const path = tempPath()
    const first = await openDatabase(path)
    first.raw
      .prepare('INSERT INTO schema_migration (version, name, applied_at, checksum) VALUES (999, ?, ?, ?)')
      .run('future', new Date().toISOString(), 'e'.repeat(64))
    first.close()
    await expect(openDatabase(path)).rejects.toThrow(/999/)
  })

  it('applies migrations in ascending version order', async () => {
    const versions = MIGRATIONS.map((m) => m.version)
    expect(versions).toEqual([...versions].sort((a, b) => a - b))
    expect(new Set(versions).size).toBe(versions.length)
  })
})

describe('foreign-key enforcement', () => {
  it('rejects a site whose structure does not exist', async () => {
    const db = await memory()
    expect(() => addSite(db, 'st-missing')).toThrow(/FOREIGN KEY/i)
  })

  it('rejects a structure whose source file does not exist', async () => {
    const db = await memory()
    expect(() => addStructure(db)).toThrow(/FOREIGN KEY/i)
  })

  it('rejects a structure whose species does not exist', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, species_id, source_file_sha256,
             space_group_hm, crystal_system, a, b, c, alpha, beta, gamma,
             symmetry_operations, provenance_kind, provenance_source, derivation_version)
           VALUES ('st-2', 'sp-nope', ?, 'P 1', 'triclinic', 5,5,5,90,90,90, '["x,y,z"]',
                   'experimental', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/FOREIGN KEY/i)
  })

  it('rejects deleting a source file still referenced by a structure', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    expect(() => db.raw.prepare('DELETE FROM source_file WHERE sha256 = ?').run(SHA_A)).toThrow(/FOREIGN KEY/i)
  })

  it('cascades site deletion when the structure is deleted', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addSite(db)
    db.raw.prepare('DELETE FROM crystal_structure WHERE structure_id = ?').run('st-1')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM structure_site').get()).toEqual({ n: 0 })
  })

  it('allows a structure with no species assignment', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    expect(db.raw.prepare('SELECT species_id FROM crystal_structure').get()).toEqual({ species_id: null })
  })
})

describe('STRICT typing', () => {
  it('rejects text in a REAL column', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
             crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
             provenance_kind, provenance_source, derivation_version)
           VALUES ('st-x', ?, 'P 1', 'triclinic', 'not-a-number', 5,5,90,90,90, '["x,y,z"]',
                   'experimental', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/cannot store TEXT/i)
  })

  it('rejects a real number in an INTEGER column', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    expect(() =>
      db.raw.prepare('UPDATE crystal_structure SET z = 1.5 WHERE structure_id = ?').run('st-1'),
    ).toThrow(/cannot store REAL/i)
  })
})

describe('CHECK constraints', () => {
  const occupancyCases: [string, number][] = [
    ['zero', 0],
    ['negative', -0.1],
    ['above one', 1.5],
  ]
  for (const [label, value] of occupancyCases) {
    it(`rejects occupancy ${label}`, async () => {
      const db = await memory()
      addSourceFile(db)
      addStructure(db)
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO structure_site (structure_id, ordinal, label, element,
               fract_x, fract_y, fract_z, occupancy) VALUES ('st-1', 0, 'Si1', 'Si', 0,0,0, ?)`,
          )
          .run(value),
      ).toThrow(/CHECK/i)
    })
  }

  it('accepts occupancy exactly 1 and a small positive occupancy', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    expect(() => addSite(db, 'st-1', 0)).not.toThrow()
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO structure_site (structure_id, ordinal, label, element,
             fract_x, fract_y, fract_z, occupancy) VALUES ('st-1', 1, 'Si2', 'Si', 0.5,0,0, 0.25)`,
        )
        .run(),
    ).not.toThrow()
  })

  const itCases = [0, 231, -1]
  for (const value of itCases) {
    it(`rejects space-group IT number ${value}`, async () => {
      const db = await memory()
      addSourceFile(db)
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_it_number,
               space_group_hm, crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
               provenance_kind, provenance_source, derivation_version)
             VALUES ('st-x', ?, ?, 'P 1', 'triclinic', 5,5,5,90,90,90, '["x,y,z"]',
                     'experimental', 'CIF · test', 'test-1')`,
          )
          .run(SHA_A, value),
      ).toThrow(/CHECK/i)
    })
  }

  it('accepts IT numbers 1 and 230, and NULL', async () => {
    const db = await memory()
    addSourceFile(db)
    for (const [i, value] of [1, 230, null].entries()) {
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_it_number,
               space_group_hm, crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
               provenance_kind, provenance_source, derivation_version)
             VALUES (?, ?, ?, 'P 1', 'triclinic', 5,5,5,90,90,90, '["x,y,z"]',
                     'experimental', 'CIF · test', 'test-1')`,
          )
          .run(`st-${i}`, SHA_A, value),
      ).not.toThrow()
    }
  })

  const angleCases: [string, number][] = [
    ['180', 180],
    ['0', 0],
    ['negative', -90],
    ['above 180', 200],
  ]
  for (const [label, value] of angleCases) {
    it(`rejects cell angle ${label}`, async () => {
      const db = await memory()
      addSourceFile(db)
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
               crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
               provenance_kind, provenance_source, derivation_version)
             VALUES ('st-x', ?, 'P 1', 'triclinic', 5,5,5, ?,90,90, '["x,y,z"]',
                     'experimental', 'CIF · test', 'test-1')`,
          )
          .run(SHA_A, value),
      ).toThrow(/CHECK/i)
    })
  }

  it('rejects a non-positive cell length', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
             crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
             provenance_kind, provenance_source, derivation_version)
           VALUES ('st-x', ?, 'P 1', 'triclinic', 0,5,5,90,90,90, '["x,y,z"]',
                   'experimental', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/CHECK/i)
  })

  it('rejects an unknown provenance kind', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
             crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
             provenance_kind, provenance_source, derivation_version)
           VALUES ('st-x', ?, 'P 1', 'triclinic', 5,5,5,90,90,90, '["x,y,z"]',
                   'measured', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/CHECK/i)
  })

  const kinds = ['experimental', 'literature', 'calculated', 'illustrative', 'encyclopedic', 'unknown']
  for (const [i, kind] of kinds.entries()) {
    it(`accepts provenance kind ${kind}`, async () => {
      const db = await memory()
      addSourceFile(db)
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
               crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
               provenance_kind, provenance_source, derivation_version)
             VALUES (?, ?, 'P 1', 'triclinic', 5,5,5,90,90,90, '["x,y,z"]', ?, 'CIF · test', 'test-1')`,
          )
          .run(`st-${i}`, SHA_A, kind),
      ).not.toThrow()
    })
  }

  const systems = ['triclinic', 'monoclinic', 'orthorhombic', 'tetragonal', 'trigonal', 'hexagonal', 'cubic']
  for (const [i, system] of systems.entries()) {
    it(`accepts crystal system ${system}`, async () => {
      const db = await memory()
      addSourceFile(db)
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
               crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
               provenance_kind, provenance_source, derivation_version)
             VALUES (?, ?, 'P 1', ?, 5,5,5,90,90,90, '["x,y,z"]', 'experimental', 'CIF · test', 'test-1')`,
          )
          .run(`st-${i}`, SHA_A, system),
      ).not.toThrow()
    })
  }

  it('rejects an unknown crystal system', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
             crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
             provenance_kind, provenance_source, derivation_version)
           VALUES ('st-x', ?, 'P 1', 'amorphous', 5,5,5,90,90,90, '["x,y,z"]',
                   'experimental', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/CHECK/i)
  })

  const badHashes: [string, string][] = [
    ['too short', 'abc'],
    ['uppercase hex', 'A'.repeat(64)],
    ['non-hex characters', 'z'.repeat(64)],
  ]
  for (const [label, value] of badHashes) {
    it(`rejects a sha256 that is ${label}`, async () => {
      const db = await memory()
      expect(() => addSourceFile(db, value)).toThrow(/CHECK/i)
    })
  }

  it('rejects a zero or negative byte_size', async () => {
    const db = await memory()
    for (const size of [0, -1]) {
      expect(() =>
        db.raw
          .prepare(
            `INSERT INTO source_file (sha256, storage_key, media_type, format, byte_size)
             VALUES (?, ?, 'chemical/x-cif', 'cif', ?)`,
          )
          .run(SHA_B, SHA_B, size),
      ).toThrow(/CHECK/i)
    }
  })

  it('rejects an unknown artifact format', async () => {
    const db = await memory()
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO source_file (sha256, storage_key, media_type, format, byte_size)
           VALUES (?, ?, 'application/octet-stream', 'exe', 10)`,
        )
        .run(SHA_A, SHA_A),
    ).toThrow(/CHECK/i)
  })

  it('rejects malformed JSON in symmetry_operations', async () => {
    const db = await memory()
    addSourceFile(db)
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO crystal_structure (structure_id, source_file_sha256, space_group_hm,
             crystal_system, a, b, c, alpha, beta, gamma, symmetry_operations,
             provenance_kind, provenance_source, derivation_version)
           VALUES ('st-x', ?, 'P 1', 'triclinic', 5,5,5,90,90,90, 'not json',
                   'experimental', 'CIF · test', 'test-1')`,
        )
        .run(SHA_A),
    ).toThrow(/CHECK/i)
  })

  it('rejects a duplicate species slug', async () => {
    const db = await memory()
    db.raw
      .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
      .run('sp-1', 'quartz', new Date().toISOString())
    expect(() =>
      db.raw
        .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
        .run('sp-2', 'quartz', new Date().toISOString()),
    ).toThrow(/UNIQUE/i)
  })

  it('rejects a duplicate site ordinal within one structure', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addSite(db, 'st-1', 0)
    expect(() => addSite(db, 'st-1', 0)).toThrow(/UNIQUE/i)
  })
})

describe('transactions', () => {
  it('rolls back every write when the body throws', async () => {
    const db = await memory()
    expect(() =>
      db.transaction(() => {
        addSourceFile(db)
        addStructure(db)
        addSite(db)
        throw new Error('abort')
      }),
    ).toThrow('abort')
    for (const table of ['source_file', 'crystal_structure', 'structure_site']) {
      expect(db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 })
    }
  })

  it('commits when the body returns', async () => {
    const db = await memory()
    const result = db.transaction(() => {
      addSourceFile(db)
      addStructure(db)
      return 'ok'
    })
    expect(result).toBe('ok')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM crystal_structure').get()).toEqual({ n: 1 })
  })

  it('rolls back a nested savepoint without losing the outer transaction', async () => {
    const db = await memory()
    db.transaction(() => {
      db.raw
        .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
        .run('sp-outer', 'outer', new Date().toISOString())
      expect(() =>
        db.transaction(() => {
          db.raw
            .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
            .run('sp-inner', 'inner', new Date().toISOString())
          throw new Error('inner abort')
        }),
      ).toThrow('inner abort')
    })
    const slugs = db.raw.prepare('SELECT slug FROM mineral_species ORDER BY slug').all()
    expect(slugs).toEqual([{ slug: 'outer' }])
  })

  it('leaves the database usable after a rollback', async () => {
    const db = await memory()
    expect(() =>
      db.transaction(() => {
        addSourceFile(db)
        throw new Error('abort')
      }),
    ).toThrow('abort')
    expect(() => db.transaction(() => addSourceFile(db, SHA_B))).not.toThrow()
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM source_file').get()).toEqual({ n: 1 })
  })
})

// Builds a database exactly as P1.5 left it: migration 1 applied, ledger row
// written with the real checksum, user_version 1, no validation tables.
async function writeP15Database(path: string): Promise<void> {
  const raw = new DatabaseSync(path)
  raw.exec('PRAGMA foreign_keys = ON')
  raw.exec(`
    CREATE TABLE IF NOT EXISTS schema_migration (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL,
      checksum TEXT NOT NULL
    ) STRICT`)
  const initial = MIGRATIONS[0]
  raw.exec(initial.sql)
  raw
    .prepare('INSERT INTO schema_migration (version, name, applied_at, checksum) VALUES (?, ?, ?, ?)')
    .run(initial.version, initial.name, '2026-11-12T00:00:00.000Z', await sha256Hex(initial.sql))
  raw.exec(`PRAGMA user_version = ${initial.version}`)
  raw.close()
}

function addRun(db: Database, runId = 'run-1', structureId = 'st-1'): void {
  db.raw
    .prepare(
      `INSERT INTO validation_run (
         run_id, structure_id, validator_id, validator_version, app_version,
         space_group_lib_version, element_table_version, ran_at, input_sha256,
         tolerances_json, status, error_count, warning_count, info_count)
       VALUES (?, ?, 'mineralverse.cif.consistency', '1.0.0', '0.1.0', '3.6.13',
               'iupac2021', '2026-11-13T00:00:00.000Z', ?, '{}', 'pass', 0, 0, 0)`,
    )
    .run(runId, structureId, SHA_A)
}

function addMessage(db: Database, runId = 'run-1', ordinal = 0, severity = 'error'): void {
  db.raw
    .prepare(
      `INSERT INTO validation_message (message_id, run_id, ordinal, severity, code, message)
       VALUES (?, ?, ?, ?, 'CELL_CONTENTS_MISMATCH', 'a finding')`,
    )
    .run(`${runId}:${severity}:${ordinal}`, runId, ordinal, severity)
}

describe('P1.6 validation schema', () => {
  it('upgrades a P1.5 database to the current schema version', async () => {
    const path = tempPath()
    await writeP15Database(path)
    const db = await openDatabase(path)
    open.push(db)
    expect(db.schemaVersion).toBe(MIGRATIONS[MIGRATIONS.length - 1].version)
    const tables = db.raw
      .prepare(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`)
      .all()
      .map((r) => (r as { name: string }).name)
    expect(tables).toContain('validation_run')
    expect(tables).toContain('validation_message')
  })

  it('does not re-apply or alter the migration-1 ledger row when upgrading', async () => {
    const path = tempPath()
    await writeP15Database(path)
    const before = new DatabaseSync(path)
    const original = before.prepare('SELECT * FROM schema_migration WHERE version = 1').get()
    before.close()

    const db = await openDatabase(path)
    open.push(db)
    expect(db.raw.prepare('SELECT * FROM schema_migration WHERE version = 1').get()).toEqual(original)
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM schema_migration').get()).toEqual({
      n: MIGRATIONS.length,
    })
  })

  it('preserves existing P1.5 rows across the upgrade', async () => {
    const path = tempPath()
    await writeP15Database(path)
    const seeded = new DatabaseSync(path)
    seeded.exec('PRAGMA foreign_keys = ON')
    seeded
      .prepare(
        `INSERT INTO source_file (sha256, storage_key, media_type, format, byte_size)
         VALUES (?, ?, 'chemical/x-cif', 'cif', 100)`,
      )
      .run(SHA_A, SHA_A)
    seeded
      .prepare(
        `INSERT INTO crystal_structure (
           structure_id, source_file_sha256, space_group_hm, crystal_system,
           a, b, c, alpha, beta, gamma, symmetry_operations,
           provenance_kind, provenance_source, derivation_version)
         VALUES ('st-1', ?, 'P 1', 'triclinic', 5, 5, 5, 90, 90, 90, '["x,y,z"]',
                 'experimental', 'CIF · test', 'test-1')`,
      )
      .run(SHA_A)
    seeded
      .prepare(
        `INSERT INTO structure_site (structure_id, ordinal, label, element,
           fract_x, fract_y, fract_z, occupancy)
         VALUES ('st-1', 0, 'Si1', 'Si', 0, 0, 0, 1)`,
      )
      .run()
    seeded.close()

    const db = await openDatabase(path)
    open.push(db)
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM source_file').get()).toEqual({ n: 1 })
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM crystal_structure').get()).toEqual({ n: 1 })
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM structure_site').get()).toEqual({ n: 1 })
    expect(db.raw.prepare('SELECT label FROM structure_site').get()).toEqual({ label: 'Si1' })
  })

  it('rejects a run whose structure does not exist', async () => {
    const db = await memory()
    expect(() => addRun(db, 'run-1', 'st-missing')).toThrow(/FOREIGN KEY/i)
  })

  it('rejects a message whose run does not exist', async () => {
    const db = await memory()
    expect(() => addMessage(db, 'run-missing')).toThrow(/FOREIGN KEY/i)
  })

  it('rejects a duplicate run_id', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    expect(() => addRun(db)).toThrow(/UNIQUE|PRIMARY KEY/i)
  })

  it('keeps two runs for one structure independent', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db, 'run-1')
    addMessage(db, 'run-1', 0, 'error')
    addRun(db, 'run-2')
    addMessage(db, 'run-2', 0, 'warning')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_run').get()).toEqual({ n: 2 })
    const rows = db.raw
      .prepare('SELECT run_id, severity FROM validation_message ORDER BY run_id')
      .all()
    expect(rows).toEqual([
      { run_id: 'run-1', severity: 'error' },
      { run_id: 'run-2', severity: 'warning' },
    ])
  })

  it("deletes a run's messages when the run is deleted", async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    addMessage(db)
    db.raw.prepare('DELETE FROM validation_run WHERE run_id = ?').run('run-1')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_message').get()).toEqual({ n: 0 })
  })

  it('deletes runs and messages when their structure is deleted', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    addMessage(db)
    db.raw.prepare('DELETE FROM crystal_structure WHERE structure_id = ?').run('st-1')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_run').get()).toEqual({ n: 0 })
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_message').get()).toEqual({ n: 0 })
  })

  it('rejects an unknown severity', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    expect(() => addMessage(db, 'run-1', 0, 'critical')).toThrow(/CHECK/i)
  })

  it('rejects an unknown status', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    expect(() =>
      db.raw.prepare('UPDATE validation_run SET status = ? WHERE run_id = ?').run('ok', 'run-1'),
    ).toThrow(/CHECK/i)
  })

  it('accepts every documented status', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    for (const status of ['pass', 'fail', 'error', 'skipped']) {
      addRun(db, `run-${status}`)
      expect(() =>
        db.raw.prepare('UPDATE validation_run SET status = ? WHERE run_id = ?').run(status, `run-${status}`),
      ).not.toThrow()
    }
  })

  it('rejects malformed tolerances JSON', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    expect(() =>
      db.raw.prepare('UPDATE validation_run SET tolerances_json = ? WHERE run_id = ?').run('{oops', 'run-1'),
    ).toThrow(/CHECK/i)
  })

  it('rejects a malformed input_sha256', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    for (const bad of ['abc', 'A'.repeat(64), 'g'.repeat(64)]) {
      expect(() =>
        db.raw.prepare('UPDATE validation_run SET input_sha256 = ? WHERE run_id = ?').run(bad, 'run-1'),
      ).toThrow(/CHECK/i)
    }
  })

  it('rejects negative finding counts', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    for (const column of ['error_count', 'warning_count', 'info_count']) {
      expect(() =>
        db.raw.prepare(`UPDATE validation_run SET ${column} = -1 WHERE run_id = ?`).run('run-1'),
      ).toThrow(/CHECK/i)
    }
  })

  it('rejects a duplicate ordinal within one severity', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    addMessage(db, 'run-1', 0, 'error')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO validation_message (message_id, run_id, ordinal, severity, code, message)
           VALUES ('other', 'run-1', 0, 'error', 'X', 'y')`,
        )
        .run(),
    ).toThrow(/UNIQUE/i)
  })

  it('allows the same ordinal under different severities', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    addRun(db)
    addMessage(db, 'run-1', 0, 'error')
    addMessage(db, 'run-1', 0, 'warning')
    addMessage(db, 'run-1', 0, 'info')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_message').get()).toEqual({ n: 3 })
  })

  it('rolls back a run and its messages together when the transaction aborts', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    expect(() =>
      db.transaction(() => {
        addRun(db)
        addMessage(db)
        throw new Error('abort')
      }),
    ).toThrow('abort')
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_run').get()).toEqual({ n: 0 })
    expect(db.raw.prepare('SELECT COUNT(*) AS n FROM validation_message').get()).toEqual({ n: 0 })
  })
})

// Builds a database exactly as P1.6 left it: migrations 1 and 2 applied, both
// ledger rows written with their real checksums, user_version 2.
async function writeP16Database(path: string): Promise<void> {
  await writeP15Database(path)
  const raw = new DatabaseSync(path)
  raw.exec('PRAGMA foreign_keys = ON')
  const validation = MIGRATIONS[1]
  raw.exec(validation.sql)
  raw
    .prepare('INSERT INTO schema_migration (version, name, applied_at, checksum) VALUES (?, ?, ?, ?)')
    .run(validation.version, validation.name, '2026-11-13T00:00:00.000Z', await sha256Hex(validation.sql))
  raw.exec(`PRAGMA user_version = ${validation.version}`)
  raw.close()
}

function addSpecies(db: Database, speciesId: string): void {
  db.raw
    .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
    .run(speciesId, speciesId, '2026-11-13T00:00:00.000Z')
}

function addReference(db: Database, referenceId: string): void {
  db.raw
    .prepare('INSERT INTO reference (reference_id, citation_text, used_for) VALUES (?, ?, ?)')
    .run(referenceId, 'Citation.', 'Testing.')
}

function addAssertion(db: Database, assertionId: string, speciesId: string): void {
  db.raw
    .prepare(
      `INSERT INTO assertion
       (assertion_id, species_id, predicate, value_text, value_kind, value_status,
        provenance_kind, is_preferred, created_at)
       VALUES (?, ?, 'name', 'Quartz', 'text', 'present', 'literature', 0, ?)`,
    )
    .run(assertionId, speciesId, '2026-11-13T00:00:00.000Z')
}

describe('P1.7 species schema', () => {
  it('marks every new table STRICT', async () => {
    const db = await memory()
    const rows = db.raw
      .prepare(
        `SELECT name FROM sqlite_master WHERE type='table' AND name IN
         ('species_relation','specimen','reference','assertion','assertion_evidence')`,
      )
      .all() as { name: string }[]
    expect(rows.length).toBe(5)
    for (const { name } of rows) {
      const sql = (
        db.raw.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get(name) as { sql: string }
      ).sql
      expect(sql.trim().endsWith('STRICT')).toBe(true)
    }
  })

  it('adds is_preferred to crystal_structure defaulting to 0', async () => {
    const db = await memory()
    addSourceFile(db)
    addStructure(db)
    const row = db.raw
      .prepare('SELECT is_preferred FROM crystal_structure WHERE structure_id = ?')
      .get('st-1') as { is_preferred: number }
    expect(row.is_preferred).toBe(0)
  })

  it('rejects a relation_kind outside the five approved values', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    addSpecies(db, 'sp-b')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO species_relation
           (relation_id, from_species_id, to_species_id, relation_kind, is_symmetric)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run('rel-1', 'sp-a', 'sp-b', 'same_as', 0),
    ).toThrow(/CHECK constraint failed/)
  })

  it('forces is_symmetric to match the relation kind', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    addSpecies(db, 'sp-b')
    const insert = db.raw.prepare(
      `INSERT INTO species_relation
       (relation_id, from_species_id, to_species_id, relation_kind, is_symmetric)
       VALUES (?, ?, ?, ?, ?)`,
    )
    expect(() => insert.run('rel-1', 'sp-a', 'sp-b', 'polymorph_of', 1)).toThrow(
      /CHECK constraint failed/,
    )
    expect(() => insert.run('rel-2', 'sp-a', 'sp-b', 'series_with', 0)).toThrow(
      /CHECK constraint failed/,
    )
    expect(() => insert.run('rel-3', 'sp-a', 'sp-b', 'series_with', 1)).not.toThrow()
  })

  it('rejects a self-relation', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO species_relation
           (relation_id, from_species_id, to_species_id, relation_kind, is_symmetric)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run('rel-1', 'sp-a', 'sp-a', 'polymorph_of', 0),
    ).toThrow(/CHECK constraint failed/)
  })

  it('requires at least one assertion subject', async () => {
    const db = await memory()
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO assertion
           (assertion_id, predicate, value_kind, value_status, provenance_kind, is_preferred, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('as-1', 'name', 'text', 'present', 'literature', 0, '2026-11-13T00:00:00.000Z'),
    ).toThrow(/CHECK constraint failed/)
  })

  it('requires a value when value_status is present', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO assertion
           (assertion_id, species_id, predicate, value_kind, value_status, provenance_kind, is_preferred, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('as-1', 'sp-a', 'name', 'text', 'present', 'literature', 0, '2026-11-13T00:00:00.000Z'),
    ).toThrow(/CHECK constraint failed/)
  })

  it('accepts an unknown value with no value columns', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO assertion
           (assertion_id, species_id, predicate, value_kind, value_status, provenance_kind, is_preferred, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('as-1', 'sp-a', 'ima_status', 'categorical', 'unknown', 'unknown', 0, '2026-11-13T00:00:00.000Z'),
    ).not.toThrow()
  })

  it('rejects an assertion provenance kind outside the six-value taxonomy', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO assertion
           (assertion_id, species_id, predicate, value_text, value_kind, value_status, provenance_kind, is_preferred, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run('as-1', 'sp-a', 'name', 'Quartz', 'text', 'present', 'theoretical', 0, '2026-11-13T00:00:00.000Z'),
    ).toThrow(/CHECK constraint failed/)
  })

  it('rejects an evidence role outside the four approved values', async () => {
    const db = await memory()
    addSpecies(db, 'sp-a')
    addReference(db, 'ref-1')
    addAssertion(db, 'as-1', 'sp-a')
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO assertion_evidence (assertion_id, reference_id, evidence_role)
           VALUES (?, ?, ?)`,
        )
        .run('as-1', 'ref-1', 'mentions'),
    ).toThrow(/CHECK constraint failed/)
  })

  it('upgrades a genuine P1.6 database without touching existing rows', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mv-p17-'))
    dirs.push(dir)
    const path = join(dir, 'p16.sqlite')
    await writeP16Database(path)

    const before = new DatabaseSync(path)
    before.exec('PRAGMA foreign_keys = ON')
    before
      .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
      .run('sp-legacy', 'legacy', '2026-11-12T00:00:00.000Z')
    before
      .prepare(
        `INSERT INTO source_file (sha256, storage_key, media_type, format, byte_size)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(SHA_A, 'key-a', 'chemical/x-cif', 'cif', 10)
    before
      .prepare(
        `INSERT INTO crystal_structure
         (structure_id, species_id, source_file_sha256, space_group_hm, crystal_system,
          a, b, c, alpha, beta, gamma, symmetry_operations, provenance_kind,
          provenance_source, derivation_version)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('st-legacy', 'sp-legacy', SHA_A, 'P 1', 'triclinic', 1, 1, 1, 90, 90, 90, '[]', 'experimental', 'src', 'parseCif/p1.5')
    before.close()

    const db = await openDatabase(path)
    open.push(db)
    expect(db.raw.prepare('PRAGMA user_version').get()).toEqual({ user_version: 3 })
    expect(
      db.raw.prepare('SELECT slug FROM mineral_species WHERE species_id = ?').get('sp-legacy'),
    ).toEqual({ slug: 'legacy' })
    expect(
      db.raw.prepare('SELECT is_preferred FROM crystal_structure WHERE structure_id = ?').get('st-legacy'),
    ).toEqual({ is_preferred: 0 })
    expect(
      db.raw.prepare('SELECT version, name FROM schema_migration ORDER BY version').all(),
    ).toEqual([
      { version: 1, name: '0001_initial' },
      { version: 2, name: '0002_validation' },
      { version: 3, name: '0003_species_assertions' },
    ])
  })

  it('leaves the historical migration checksums unchanged', async () => {
    const db = await memory()
    const rows = db.raw
      .prepare('SELECT version, checksum FROM schema_migration ORDER BY version')
      .all() as { version: number; checksum: string }[]
    expect(rows.length).toBe(3)
    for (const row of rows) {
      const migration = MIGRATIONS[row.version - 1]
      expect(row.checksum).toBe(await sha256Hex(migration.sql))
    }
  })

  // The test above recomputes from MIGRATIONS, so it would still pass if a
  // historical migration had been edited. These literals are the independent pin.
  it('pins every migration checksum to a literal', async () => {
    const pinned: [number, string][] = [
      [1, '2ceb491a1484089eb71673b08ba1d0eff4389cd6c8aaecf97dfdb0e5d47374d5'],
      [2, '5d48900d42d6934dac436eaaa1f462173ef84865c08f98814a0765ff5a7e4ded'],
      [3, '6451b4200f51f70c0cadc9e633eeab79d32881b1a3157b23e3bf5e71da8382c7'],
    ]
    expect(MIGRATIONS.map((m) => m.version)).toEqual([1, 2, 3])
    for (const [version, checksum] of pinned) {
      expect(await sha256Hex(MIGRATIONS[version - 1].sql)).toBe(checksum)
    }
  })
})