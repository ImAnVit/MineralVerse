import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from './database'
import { createAssertionRepository, type AssertionRepository } from './assertions'
import { REFERENCES, referenceById } from '../data/references'

const dirs: string[] = []
const dbs: Database[] = []

async function harness(): Promise<{ db: Database; assertions: AssertionRepository }> {
  const dir = mkdtempSync(join(tmpdir(), 'mv-assert-'))
  dirs.push(dir)
  const db = await openDatabase(join(dir, 'test.sqlite'))
  dbs.push(db)
  return { db, assertions: createAssertionRepository(db) }
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function species(db: Database, id: string): void {
  db.raw
    .prepare('INSERT INTO mineral_species (species_id, slug, created_at) VALUES (?, ?, ?)')
    .run(id, id, '2026-11-13T00:00:00.000Z')
}

const BASE = {
  assertionId: 'as-1',
  speciesId: 'sp-quartz',
  predicate: 'name',
  valueText: 'Quartz',
  valueKind: 'text' as const,
  valueStatus: 'present' as const,
  provenanceKind: 'literature' as const,
}

describe('assertions', () => {
  it('round-trips a text assertion', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion(BASE)
    expect(h.assertions.getAssertion('as-1')).toMatchObject({
      assertionId: 'as-1',
      speciesId: 'sp-quartz',
      predicate: 'name',
      valueText: 'Quartz',
      valueKind: 'text',
      valueStatus: 'present',
      provenanceKind: 'literature',
      isPreferred: false,
    })
  })

  it('returns null for an unknown assertion', async () => {
    const h = await harness()
    expect(h.assertions.getAssertion('as-nope')).toBeNull()
  })

  it('records an unknown taxonomic status without inventing a value', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion({
      ...BASE,
      assertionId: 'as-ima',
      predicate: 'ima_status',
      valueText: null,
      valueKind: 'categorical',
      valueStatus: 'unknown',
      provenanceKind: 'unknown',
      note: 'D6 unresolved: alpha- vs beta-quartz species status not consulted.',
    })
    const stored = h.assertions.getAssertion('as-ima')
    expect(stored?.valueStatus).toBe('unknown')
    expect(stored?.valueText).toBeNull()
    expect(stored?.valueNum).toBeNull()
  })

  it('keeps missing, unknown and not_applicable distinct', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    for (const status of ['missing', 'unknown', 'not_applicable'] as const) {
      h.assertions.createAssertion({
        ...BASE,
        assertionId: `as-${status}`,
        predicate: `p_${status}`,
        valueText: null,
        valueStatus: status,
      })
    }
    const stored = h.assertions.listAssertions({ speciesId: 'sp-quartz' })
    expect(stored.map((a) => a.valueStatus).sort()).toEqual(['missing', 'not_applicable', 'unknown'])
  })

  it('preserves the verbatim source literal alongside a numeric value', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion({
      ...BASE,
      assertionId: 'as-a',
      predicate: 'cell_length_a',
      valueNum: 4.916,
      valueNumSu: 0.001,
      valueText: '4.916(1)',
      unit: 'angstrom',
      valueKind: 'ratio',
    })
    const stored = h.assertions.getAssertion('as-a')
    expect(stored?.valueNum).toBe(4.916)
    expect(stored?.valueNumSu).toBe(0.001)
    expect(stored?.valueText).toBe('4.916(1)')
  })

  it('rejects a present assertion with no value', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    expect(() =>
      h.assertions.createAssertion({ ...BASE, valueText: null, valueNum: null, valueJson: null }),
    ).toThrow(/CHECK constraint failed/)
  })

  it('rejects an assertion with no subject', async () => {
    const h = await harness()
    expect(() => h.assertions.createAssertion({ ...BASE, speciesId: null })).toThrow(
      /CHECK constraint failed/,
    )
  })

  it('stores Mohs hardness as ordinal, never ratio', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion({
      ...BASE,
      assertionId: 'as-hard',
      predicate: 'hardness_mohs',
      valueNum: 7,
      valueText: '7',
      valueKind: 'ordinal',
      unit: null,
    })
    expect(h.assertions.getAssertion('as-hard')?.valueKind).toBe('ordinal')
  })

  it('keeps two conflicting determinations instead of overwriting', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion({ ...BASE, assertionId: 'as-a', valueText: 'Study A' })
    h.assertions.createAssertion({ ...BASE, assertionId: 'as-b', valueText: 'Study B' })
    const list = h.assertions.listAssertions({ speciesId: 'sp-quartz' })
    expect(list.map((a) => a.valueText).sort()).toEqual(['Study A', 'Study B'])
  })

  it('records a superseding assertion without deleting the earlier one', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion({ ...BASE, assertionId: 'as-old', valueText: 'Old' })
    h.assertions.createAssertion({ ...BASE, assertionId: 'as-new', valueText: 'New' })
    h.db.raw
      .prepare('UPDATE assertion SET superseded_by = ? WHERE assertion_id = ?')
      .run('as-new', 'as-old')
    expect(h.assertions.getAssertion('as-old')?.supersededBy).toBe('as-new')
    expect(h.assertions.getAssertion('as-old')?.valueText).toBe('Old')
  })

  it('lists by structure subject independently of species subject', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.createAssertion(BASE)
    expect(h.assertions.listAssertions({ structureId: 'st-nope' })).toEqual([])
    expect(h.assertions.listAssertions({ speciesId: 'sp-quartz' }).length).toBe(1)
  })
})

describe('evidence', () => {
  it('models the Raman compilation chain as two evidence rows', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.seedReferences(REFERENCES)
    h.assertions.createAssertion({ ...BASE, assertionId: 'as-raman', predicate: 'raman_position' })
    h.assertions.addEvidence({
      assertionId: 'as-raman',
      referenceId: 'li2024',
      evidenceRole: 'compiled_from',
      locator: 'Table 2',
    })
    h.assertions.addEvidence({
      assertionId: 'as-raman',
      referenceId: 'sato1987',
      evidenceRole: 'primary',
      locator: 'Table 2, experimental column',
    })
    const evidence = h.assertions.listEvidence('as-raman')
    expect(evidence.map((e) => `${e.evidenceRole}:${e.referenceId}`).sort()).toEqual([
      'compiled_from:li2024',
      'primary:sato1987',
    ])
  })

  it('represents disagreement with a contradicting role', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.seedReferences(REFERENCES)
    h.assertions.createAssertion(BASE)
    h.assertions.addEvidence({ assertionId: 'as-1', referenceId: 'hom', evidenceRole: 'supporting' })
    h.assertions.addEvidence({
      assertionId: 'as-1',
      referenceId: 'mindat',
      evidenceRole: 'contradicting',
      quote: 'Different value.',
    })
    expect(h.assertions.listEvidence('as-1').length).toBe(2)
  })

  it('rejects an unknown evidence role', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.seedReferences(REFERENCES)
    h.assertions.createAssertion(BASE)
    expect(() =>
      h.assertions.addEvidence({
        assertionId: 'as-1',
        referenceId: 'hom',
        evidenceRole: 'mentions' as never,
      }),
    ).toThrow(/CHECK constraint failed/)
  })

  it('cascades evidence when the assertion is deleted', async () => {
    const h = await harness()
    species(h.db, 'sp-quartz')
    h.assertions.seedReferences(REFERENCES)
    h.assertions.createAssertion(BASE)
    h.assertions.addEvidence({ assertionId: 'as-1', referenceId: 'hom', evidenceRole: 'primary' })
    h.db.raw.prepare('DELETE FROM assertion WHERE assertion_id = ?').run('as-1')
    expect(h.assertions.listEvidence('as-1')).toEqual([])
  })
})

describe('references', () => {
  it('seeds every registered reference losslessly', async () => {
    const h = await harness()
    expect(h.assertions.seedReferences(REFERENCES)).toBe(REFERENCES.length)
    const stored = h.assertions.listReferences()
    expect(stored.length).toBe(REFERENCES.length)
    for (const ref of REFERENCES) {
      expect(h.assertions.getReference(ref.id)).toEqual(ref)
    }
  })

  it('keeps every existing id resolvable through referenceById', async () => {
    const h = await harness()
    h.assertions.seedReferences(REFERENCES)
    for (const ref of REFERENCES) {
      expect(referenceById(ref.id)?.citation).toBe(ref.citation)
      expect(h.assertions.getReference(ref.id)?.id).toBe(ref.id)
    }
  })

  it('leaves reference_type NULL because SourceRef does not record one', async () => {
    const h = await harness()
    h.assertions.seedReferences(REFERENCES)
    const rows = h.db.raw.prepare('SELECT reference_type FROM reference').all()
    expect(
      rows.every((r) => (r as { reference_type: string | null }).reference_type === null),
    ).toBe(true)
  })

  it('is idempotent when seeded twice', async () => {
    const h = await harness()
    h.assertions.seedReferences(REFERENCES)
    expect(h.assertions.seedReferences(REFERENCES)).toBe(REFERENCES.length)
    expect(h.assertions.listReferences().length).toBe(REFERENCES.length)
  })

  it('preserves rruff honesty: a database reference with no assertions attached', async () => {
    const h = await harness()
    h.assertions.seedReferences(REFERENCES)
    expect(h.assertions.getReference('rruff')?.usedFor).toContain('not used for numeric values')
    expect(h.assertions.listEvidence('as-nope')).toEqual([])
  })

  it('rejects a duplicate DOI', async () => {
    const h = await harness()
    h.assertions.upsertReference({ id: 'r1', citation: 'A.', usedFor: 'x', doi: '10.1/abc' })
    expect(() =>
      h.assertions.upsertReference({ id: 'r2', citation: 'B.', usedFor: 'y', doi: '10.1/abc' }),
    ).toThrow(/UNIQUE/)
  })
})