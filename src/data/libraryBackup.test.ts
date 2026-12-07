import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { MineralRecord } from '../types/mineral'
import { buildQuartzRecord, recordFromCif } from './library'
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  buildLibraryBackup,
  parseLibraryBackup,
  planRestore,
} from './libraryBackup'

const FIXTURE_DIR = join(__dirname, '..', 'lib', '__fixtures__', 'cif')
const CLOCK = '2026-11-14T12:00:00.000Z'

async function fixtureRecords(): Promise<MineralRecord[]> {
  const files = readdirSync(FIXTURE_DIR).filter((f) => f.endsWith('.cif')).sort()
  const out: MineralRecord[] = []
  for (const f of files) {
    const { record } = await recordFromCif(readFileSync(join(FIXTURE_DIR, f), 'utf8'), f)
    if (!record) throw new Error(`fixture ${f} failed to parse`)
    out.push(record)
  }
  return out
}

describe('library backup envelope', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CLOCK))
  })
  afterEach(() => { vi.useRealTimers() })

  it('exports every imported record with the versioned envelope metadata', async () => {
    const records = await fixtureRecords()
    const backup = buildLibraryBackup(records, CLOCK)
    expect(backup.format).toBe(BACKUP_FORMAT)
    expect(backup.backupVersion).toBe(BACKUP_VERSION)
    expect(backup.schemaVersion).toBe('1.0.0')
    expect(backup.exportedAt).toBe(CLOCK)
    expect(backup.recordCount).toBe(14)
    expect(backup.records).toStrictEqual(records)
    expect(backup.appVersion).toBeTruthy()
    expect(backup.validatorVersion).toBe('1.0.0')
    expect(backup.spaceGroupLibVersion).toBe('3.6.13')
  })

  it('round-trips through JSON preserving every representable field', async () => {
    const records = await fixtureRecords()
    const text = JSON.stringify(buildLibraryBackup(records, CLOCK), null, 2)
    const parsed = parseLibraryBackup(text)
    expect(parsed.errors).toStrictEqual([])
    expect(parsed.backup?.recordCount).toBe(records.length)
    // JSON cannot carry `undefined`: parseCif writes explicit undefined for absent
    // provenance fields, so the reference is normalised the same way. Any real
    // field loss, reordering or mutation by the envelope still fails this.
    expect(parsed.backup?.records).toStrictEqual(JSON.parse(JSON.stringify(records)))
    for (const [i, r] of parsed.backup!.records.entries()) {
      expect(r.id).toBe(records[i].id)
      expect(r.structure.rawCif).toBe(records[i].structure.rawCif)
      expect(r.structure.provenance.sha256).toBe(records[i].structure.provenance.sha256)
      expect(r.structure.validation).toStrictEqual(records[i].structure.validation)
    }
  })

  it('rejects non-JSON, non-object, wrong format, future version and count mismatch', async () => {
    const records = await fixtureRecords()
    const good = buildLibraryBackup(records, CLOCK)
    const cases: [string, unknown][] = [
      ['not json', '{broken'],
      ['a JSON array', JSON.stringify([1, 2])],
      ['wrong format', { ...good, format: 'something-else' }],
      ['future version', { ...good, backupVersion: BACKUP_VERSION + 1 }],
      ['truncated', { ...good, recordCount: 99 }],
      ['records not an array', { ...good, records: 'nope' }],
    ]
    for (const [label, value] of cases) {
      const text = typeof value === 'string' ? value : JSON.stringify(value)
      const parsed = parseLibraryBackup(text)
      expect(parsed.backup, label).toBeNull()
      expect(parsed.errors.length, label).toBeGreaterThan(0)
    }
  })

  it('excludes the bundled reference record, which ships with the application', async () => {
    const quartz = buildQuartzRecord()
    const records = await fixtureRecords()
    const imported = records.filter((r) => !r.bundled)
    const backup = buildLibraryBackup(imported, CLOCK)
    expect(backup.records.some((r) => r.id === quartz.id)).toBe(false)
    expect(backup.recordCount).toBe(imported.length)
  })
})

function summarize(plan: { entries: { outcome: string }[] }) {
  const counts = { restored: 0, existing: 0, rejected: 0, conflict: 0 }
  for (const e of plan.entries) counts[e.outcome as keyof typeof counts]++
  return counts
}

// JSON drops keys whose value is undefined; both forms read as undefined to
// every consumer, so this is the faithful reference for a round-tripped record.
function jsonClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

describe('restore planning', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CLOCK))
  })
  afterEach(() => { vi.useRealTimers() })

  it('restores all fourteen fixtures into an empty library, preserving ids, CIF, provenance and science', async () => {
    const records = await fixtureRecords()
    const backup = parseLibraryBackup(JSON.stringify(buildLibraryBackup(records, CLOCK))).backup!
    const plan = await planRestore(backup, [])
    expect(summarize(plan)).toStrictEqual({ restored: 14, existing: 0, rejected: 0, conflict: 0 })
    expect(plan.accepted).toStrictEqual(jsonClone(records))
    for (const [i, r] of plan.accepted.entries()) {
      expect(r.id).toBe(records[i].id)
      expect(r.structure.rawCif).toBe(records[i].structure.rawCif)
      expect(r.structure.provenance).toStrictEqual(jsonClone(records[i].structure.provenance))
      expect(r.structure.validation).toStrictEqual(records[i].structure.validation)
      expect(r.structure.atoms).toStrictEqual(records[i].structure.atoms)
      expect(r.structure.sites).toStrictEqual(records[i].structure.sites)
      expect(r.structure.lattice).toStrictEqual(records[i].structure.lattice)
    }
  })

  it('reproduces the real bundled quartz record through the same pipeline', async () => {
    const quartz = buildQuartzRecord()
    const asImported: MineralRecord = { ...quartz, id: 'imported-quartz-copy', bundled: false }
    const backup = buildLibraryBackup([asImported], CLOCK)
    const plan = await planRestore(backup, [])
    expect(plan.accepted).toStrictEqual([asImported])
    expect(plan.accepted[0].structure.rawCif).toBe(quartz.structure.rawCif)
  })

  it('is idempotent: restoring the same backup twice yields no duplicates', async () => {
    const records = await fixtureRecords()
    const backup = buildLibraryBackup(records, CLOCK)
    const first = await planRestore(backup, [])
    const second = await planRestore(backup, first.accepted)
    expect(summarize(second)).toStrictEqual({ restored: 0, existing: 14, rejected: 0, conflict: 0 })
    expect(second.accepted).toStrictEqual([])
  })

  it('reports a conflicting id with different CIF content instead of overwriting', async () => {
    const records = await fixtureRecords()
    const halite = records.find((r) => r.structure.rawCif.includes('NaCl')) ?? records[0]
    const other = records.find((r) => r.id !== halite.id)!
    const impostor: MineralRecord = { ...other, id: halite.id }
    const backup = buildLibraryBackup([impostor], CLOCK)
    const plan = await planRestore(backup, [halite])
    expect(summarize(plan)).toStrictEqual({ restored: 0, existing: 0, rejected: 0, conflict: 1 })
    expect(plan.accepted).toStrictEqual([])
    expect(plan.entries[0].code).toBe('record-id-conflict')
  })

  it('rejects a record whose rawCif no longer hashes to its recorded provenance.sha256', async () => {
    const records = await fixtureRecords()
    const target = records.find((r) => r.structure.provenance.sha256)!
    const corrupted: MineralRecord = {
      ...target,
      structure: { ...target.structure, rawCif: target.structure.rawCif + '\n# tampered\n' },
    }
    const plan = await planRestore(buildLibraryBackup([corrupted], CLOCK), [])
    expect(summarize(plan)).toStrictEqual({ restored: 0, existing: 0, rejected: 1, conflict: 0 })
    expect(plan.entries[0].code).toBe('record-cif-checksum')
  })

  it('rejects a record whose exported science disagrees with a fresh parse', async () => {
    const records = await fixtureRecords()
    const target = records[0]
    const tampered: MineralRecord = {
      ...target,
      structure: {
        ...target.structure,
        lattice: { ...target.structure.lattice, a: target.structure.lattice.a + 1 },
      },
    }
    const plan = await planRestore(buildLibraryBackup([tampered], CLOCK), [])
    expect(plan.entries[0].outcome).toBe('rejected')
    expect(plan.entries[0].code).toBe('record-scientific-mismatch')
    expect(plan.entries[0].reason).toContain('lattice')
  })

  it('rejects malformed, unsupported-version, bundled and duplicate-id records without touching the rest', async () => {
    const records = await fixtureRecords()
    const good = records[0]
    const bad: unknown[] = [
      null,
      { ...good, schemaVersion: '9.9.9' },
      { ...good, id: 'imported-bundled', bundled: true },
      { ...good, name: 42 },
      good,
    ]
    const backup = buildLibraryBackup([good, ...(bad as MineralRecord[])], CLOCK)
    const plan = await planRestore(backup, [])
    expect(plan.accepted).toStrictEqual([good])
    expect(plan.entries.map((e) => [e.index, e.outcome, e.code])).toStrictEqual([
      [0, 'restored', 'record-restored'],
      [1, 'rejected', 'record-malformed'],
      [2, 'rejected', 'record-unsupported-version'],
      [3, 'rejected', 'record-bundled-flag'],
      [4, 'rejected', 'record-malformed'],
      [5, 'rejected', 'record-duplicate-id'],
    ])
    expect(plan.entries[1].id).toBeNull()
    expect(plan.entries[5].id).toBe(good.id)
  })

  it('accepts a recoverable record with unknown fields, preserved unchanged', async () => {
    const records = await fixtureRecords()
    const extra = { ...records[0], futureField: { keep: true } } as unknown as MineralRecord
    const plan = await planRestore(buildLibraryBackup([extra], CLOCK), [])
    expect(plan.accepted).toStrictEqual([extra])
    expect(plan.entries[0].code).toBe('record-unknown-fields')
  })

  it('rejects a record whose rawCif cannot be parsed and carries no checksum', async () => {
    const records = await fixtureRecords()
    const target = records[0]
    const { sha256: _drop, ...provenance } = target.structure.provenance
    const unparseable: MineralRecord = {
      ...target,
      structure: { ...target.structure, provenance, rawCif: 'this is not a CIF file' },
    }
    const plan = await planRestore(buildLibraryBackup([unparseable], CLOCK), [])
    expect(summarize(plan)).toStrictEqual({ restored: 0, existing: 0, rejected: 1, conflict: 0 })
    expect(plan.entries[0].code).toBe('record-cif-unparseable')
    expect(plan.entries[0].reason.length).toBeGreaterThan(0)
  })
})