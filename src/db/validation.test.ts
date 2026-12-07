import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from './database'
import { createArtifactStore, type ArtifactStore } from './artifacts'
import { createRepository, type Repository } from './repository'
import { createValidationRepository, type ValidationRepository } from './validation'
import { parseCif } from '../lib/cif'
import { buildValidationRun, projectValidationReport } from '../lib/validationRun'
import type { ValidationRunRecord } from '../lib/validationRun'
import type { StructureData } from '../types/mineral'

const CIF_DIR = join(__dirname, '../lib/__fixtures__/cif')
const FIXTURES = [
  'quartz-9000775.cif',
  'rutile-9004141.cif',
  'beryl-1010541.cif',
  'gypsum-2300258.cif',
  'gypsum-I-5000039.cif',
  'calcite-9000965.cif',
  'anorthoclase-9000856.cif',
  'halite-9000629.cif',
  'rutile-fullcell.cif',
]
const QUARTZ_SHA = '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'

const dirs: string[] = []
const dbs: Database[] = []

interface Harness {
  dir: string
  db: Database
  artifacts: ArtifactStore
  repo: Repository
  runs: ValidationRepository
}

async function harness(): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), 'mv-val-'))
  dirs.push(dir)
  const db = await openDatabase(join(dir, 'test.sqlite'))
  dbs.push(db)
  const artifacts = createArtifactStore(join(dir, 'artifacts'))
  return { dir, db, artifacts, repo: createRepository(db, artifacts), runs: createValidationRepository(db) }
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function fixture(name: string): StructureData {
  const text = readFileSync(join(CIF_DIR, name), 'utf8')
  const result = parseCif(text, name)
  if (!result.structure) throw new Error(`${name} failed to parse: ${result.report.errors.join('; ')}`)
  return result.structure
}

function count(db: Database, table: string): number {
  return (db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
}

function detach(h: Harness): void {
  h.db.close()
  dbs.splice(dbs.indexOf(h.db), 1)
}

async function withStructure(h: Harness, name = 'quartz-9000775.cif', id = 'st-quartz') {
  const structure = fixture(name)
  const summary = await h.repo.importStructure({ structureId: id, structure })
  return { structure, summary }
}

function runFor(structureId: string, structure: StructureData, sha: string, ranAt?: string) {
  return buildValidationRun({ structureId, inputSha256: sha, report: structure.validation, ranAt })
}

describe('creating and retrieving a run', () => {
  it('round-trips every field and every finding exactly', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    h.runs.createRun(run)
    expect(h.runs.getRun(run.runId)).toEqual(run)
  })

  it('returns null for an unknown run instead of an empty success', async () => {
    const h = await harness()
    expect(h.runs.getRun('no-such-run')).toBeNull()
  })

  it('round-trips a run that produced no findings', async () => {
    const h = await harness()
    const { summary } = await withStructure(h)
    const run = buildValidationRun({
      structureId: 'st-quartz',
      inputSha256: summary.sourceFileSha256,
      report: { errors: [], warnings: [], info: [] },
    })
    h.runs.createRun(run)
    expect(h.runs.getRun(run.runId)).toEqual(run)
    expect(h.runs.listRuns('st-quartz')).toEqual([run])
    expect(h.runs.getLatestRun('st-quartz')).toEqual(run)
    expect(count(h.db, 'validation_message')).toBe(0)
  })

  it('returns findings in canonical severity order regardless of storage order', async () => {
    const h = await harness()
    const { summary } = await withStructure(h)
    const run = buildValidationRun({
      structureId: 'st-quartz',
      inputSha256: summary.sourceFileSha256,
      report: {
        errors: ['error one', 'error two'],
        warnings: ['warning one'],
        info: ['info one', 'info two'],
      },
    })
    const shuffled: ValidationRunRecord = { ...run, findings: [...run.findings].reverse() }
    h.runs.createRun(shuffled)
    expect(h.runs.getRun(run.runId)).toEqual(run)
    expect(h.runs.listRuns('st-quartz')).toEqual([run])
    expect(h.runs.getLatestRun('st-quartz')).toEqual(run)
  })

  it('records the hash of the artifact the structure was imported from', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    expect(summary.sourceFileSha256).toBe(QUARTZ_SHA)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    h.runs.createRun(run)
    expect(h.runs.getRun(run.runId)!.inputSha256).toBe(QUARTZ_SHA)
    expect(await h.repo.verifyArtifact(QUARTZ_SHA)).toBe(true)
  })

  it('stores findings in a form that can be queried by rule code', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    h.runs.createRun(run)
    const code = run.findings[0].code
    const expected = run.findings.filter((f) => f.code === code).map((f) => f.message)
    const rows = h.db.raw
      .prepare('SELECT message FROM validation_message WHERE code = ? ORDER BY ordinal')
      .all(code) as { message: string }[]
    expect(rows.map((r) => r.message)).toEqual(expected)
    expect(expected.length).toBeGreaterThan(0)
  })
})

describe('historical runs are preserved independently', () => {
  it('keeps three runs on one structure distinct and retrievable', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const a = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-11T00:00:00.000Z')
    const b = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-12T00:00:00.000Z')
    const c = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-13T00:00:00.000Z')
    for (const run of [a, b, c]) h.runs.createRun(run)
    expect(count(h.db, 'validation_run')).toBe(3)
    expect(h.runs.getRun(a.runId)).toEqual(a)
    expect(h.runs.getRun(b.runId)).toEqual(b)
    expect(h.runs.getRun(c.runId)).toEqual(c)
  })

  it('lists runs newest first', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const older = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-11T00:00:00.000Z')
    const newer = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-13T00:00:00.000Z')
    h.runs.createRun(older)
    h.runs.createRun(newer)
    expect(h.runs.listRuns('st-quartz').map((r) => r.runId)).toEqual([newer.runId, older.runId])
  })

  it('breaks timestamp ties by insertion order', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const at = '2026-11-13T00:00:00.000Z'
    const first = runFor('st-quartz', structure, summary.sourceFileSha256, at)
    const second = runFor('st-quartz', structure, summary.sourceFileSha256, at)
    h.runs.createRun(first)
    h.runs.createRun(second)
    expect(h.runs.listRuns('st-quartz').map((r) => r.runId)).toEqual([second.runId, first.runId])
    expect(h.runs.getLatestRun('st-quartz')!.runId).toBe(second.runId)
  })

  it('returns only runs belonging to the requested structure', async () => {
    const h = await harness()
    const quartz = await withStructure(h, 'quartz-9000775.cif', 'st-quartz')
    const rutile = await withStructure(h, 'rutile-9004141.cif', 'st-rutile')
    h.runs.createRun(runFor('st-quartz', quartz.structure, quartz.summary.sourceFileSha256))
    const rutileRun = runFor('st-rutile', rutile.structure, rutile.summary.sourceFileSha256)
    h.runs.createRun(rutileRun)
    expect(h.runs.listRuns('st-rutile').map((r) => r.runId)).toEqual([rutileRun.runId])
  })

  it('leaves an earlier run untouched when a later run records different tolerances', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const old = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-11T00:00:00.000Z')
    h.runs.createRun(old)
    // Simulate a run recorded by an older build with a looser density threshold.
    const olderTolerances = { ...old.tolerances, density_rel_error: 0.1 }
    h.db.raw
      .prepare('UPDATE validation_run SET tolerances_json = ? WHERE run_id = ?')
      .run(JSON.stringify(olderTolerances), old.runId)
    const before = h.db.raw.prepare('SELECT * FROM validation_run WHERE run_id = ?').get(old.runId)

    const current = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-13T00:00:00.000Z')
    h.runs.createRun(current)

    expect(h.db.raw.prepare('SELECT * FROM validation_run WHERE run_id = ?').get(old.runId)).toEqual(before)
    expect(h.runs.getRun(old.runId)!.tolerances).toEqual(olderTolerances)
    expect(h.runs.getRun(current.runId)!.tolerances).toEqual(current.tolerances)
    expect(h.runs.getRun(old.runId)!.tolerances).not.toEqual(h.runs.getRun(current.runId)!.tolerances)
  })

  it('returns an empty list for a structure that has never been validated', async () => {
    const h = await harness()
    await withStructure(h)
    expect(h.runs.listRuns('st-quartz')).toEqual([])
  })

  it('returns null from getLatestRun when no validation exists, never a pass', async () => {
    const h = await harness()
    await withStructure(h)
    expect(h.runs.getLatestRun('st-quartz')).toBeNull()
  })

  it('returns the newest run from getLatestRun', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    h.runs.createRun(runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-11T00:00:00.000Z'))
    const newest = runFor('st-quartz', structure, summary.sourceFileSha256, '2026-11-13T00:00:00.000Z')
    h.runs.createRun(newest)
    expect(h.runs.getLatestRun('st-quartz')).toEqual(newest)
  })
})

describe('durability across close and reopen', () => {
  it('preserves runs and findings verbatim', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    h.runs.createRun(run)
    const path = join(h.dir, 'test.sqlite')
    detach(h)

    const reopened = await openDatabase(path)
    dbs.push(reopened)
    const runs = createValidationRepository(reopened)
    expect(runs.getRun(run.runId)).toEqual(run)
    expect(runs.listRuns('st-quartz')).toEqual([run])
    expect(projectValidationReport(runs.getRun(run.runId)!)).toEqual(structure.validation)
  })

  it('preserves the whole corpus end to end', async () => {
    const h = await harness()
    const stored: ValidationRunRecord[] = []
    for (const name of FIXTURES) {
      const structure = fixture(name)
      const summary = await h.repo.importStructure({ structureId: name, structure })
      const run = runFor(name, structure, summary.sourceFileSha256)
      h.runs.createRun(run)
      stored.push(run)
    }
    const path = join(h.dir, 'test.sqlite')
    detach(h)

    const reopened = await openDatabase(path)
    dbs.push(reopened)
    const runs = createValidationRepository(reopened)
    for (const run of stored) {
      expect(runs.getRun(run.runId)).toEqual(run)
      expect(projectValidationReport(runs.getRun(run.runId)!)).toEqual(fixture(run.structureId).validation)
    }
  })
})

describe('foreign keys and transactions', () => {
  it('rejects a run for a structure that does not exist and writes nothing', async () => {
    const h = await harness()
    const { structure } = await withStructure(h)
    const orphan = runFor('st-missing', structure, QUARTZ_SHA)
    expect(() => h.runs.createRun(orphan)).toThrow(/FOREIGN KEY/i)
    expect(count(h.db, 'validation_run')).toBe(0)
    expect(count(h.db, 'validation_message')).toBe(0)
  })

  it('rolls back the run and its findings when a finding violates a constraint', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    const broken: ValidationRunRecord = {
      ...run,
      findings: [
        { ordinal: 0, severity: 'warning', code: 'H_UNLOCATED', message: 'first' },
        { ordinal: 0, severity: 'warning', code: 'H_UNLOCATED', message: 'duplicate ordinal' },
      ],
    }
    expect(() => h.runs.createRun(broken)).toThrow(/UNIQUE/i)
    expect(count(h.db, 'validation_run')).toBe(0)
    expect(count(h.db, 'validation_message')).toBe(0)
  })

  it('rejects a duplicate run id and leaves the original run intact', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    const run = runFor('st-quartz', structure, summary.sourceFileSha256)
    h.runs.createRun(run)
    const messagesBefore = count(h.db, 'validation_message')
    expect(() => h.runs.createRun({ ...run, findings: [] })).toThrow(/UNIQUE|PRIMARY KEY/i)
    expect(h.runs.getRun(run.runId)).toEqual(run)
    expect(count(h.db, 'validation_message')).toBe(messagesBefore)
  })

  it('leaves the database usable after a rejected run', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    expect(() => h.runs.createRun(runFor('st-missing', structure, QUARTZ_SHA))).toThrow(/FOREIGN KEY/i)
    const good = runFor('st-quartz', structure, summary.sourceFileSha256)
    expect(() => h.runs.createRun(good)).not.toThrow()
    expect(h.runs.getRun(good.runId)).toEqual(good)
  })

  it('removes runs and findings when the structure is deleted through the P1.5 repository', async () => {
    const h = await harness()
    const { structure, summary } = await withStructure(h)
    h.runs.createRun(runFor('st-quartz', structure, summary.sourceFileSha256))
    h.repo.deleteStructure('st-quartz')
    expect(count(h.db, 'validation_run')).toBe(0)
    expect(count(h.db, 'validation_message')).toBe(0)
  })
})