import type { ProvenanceKind, SourceRef } from '../types/mineral'
import type { Database } from './database'

export type ValueKind = 'ratio' | 'interval' | 'ordinal' | 'categorical' | 'text' | 'composition'
export type ValueStatus = 'present' | 'missing' | 'unknown' | 'not_applicable'
export type EvidenceRole = 'primary' | 'supporting' | 'contradicting' | 'compiled_from'

export interface AssertionInput {
  assertionId: string
  speciesId?: string | null
  structureId?: string | null
  specimenId?: string | null
  predicate: string
  valueNum?: number | null
  valueNumSu?: number | null
  valueText?: string | null
  valueJson?: unknown
  unit?: string | null
  valueKind: ValueKind
  valueStatus: ValueStatus
  provenanceKind: ProvenanceKind
  method?: string | null
  conditionsJson?: unknown
  isPreferred?: boolean
  supersededBy?: string | null
  note?: string | null
}

export interface Assertion {
  assertionId: string
  speciesId: string | null
  structureId: string | null
  specimenId: string | null
  predicate: string
  valueNum: number | null
  valueNumSu: number | null
  valueText: string | null
  valueJson: string | null
  unit: string | null
  valueKind: ValueKind
  valueStatus: ValueStatus
  provenanceKind: ProvenanceKind
  method: string | null
  conditionsJson: string | null
  isPreferred: boolean
  supersededBy: string | null
  note: string | null
  createdAt: string
}

export interface EvidenceInput {
  assertionId: string
  referenceId: string
  evidenceRole: EvidenceRole
  locator?: string | null
  quote?: string | null
}

export interface AssertionRepository {
  createAssertion(input: AssertionInput): Assertion
  getAssertion(assertionId: string): Assertion | null
  listAssertions(subject: {
    speciesId?: string
    structureId?: string
    specimenId?: string
  }): Assertion[]
  addEvidence(input: EvidenceInput): void
  listEvidence(assertionId: string): EvidenceInput[]
  upsertReference(ref: SourceRef): void
  getReference(referenceId: string): SourceRef | null
  listReferences(): SourceRef[]
  seedReferences(refs: readonly SourceRef[]): number
}

interface AssertionRow {
  assertion_id: string
  species_id: string | null
  structure_id: string | null
  specimen_id: string | null
  predicate: string
  value_num: number | null
  value_num_su: number | null
  value_text: string | null
  value_json: string | null
  unit: string | null
  value_kind: string
  value_status: string
  provenance_kind: string
  method: string | null
  conditions_json: string | null
  is_preferred: number
  superseded_by: string | null
  note: string | null
  created_at: string
}

interface EvidenceRow {
  assertion_id: string
  reference_id: string
  evidence_role: string
  locator: string | null
  quote: string | null
}

interface ReferenceRow {
  reference_id: string
  doi: string | null
  citation_text: string
  url: string | null
  used_for: string
  accessed_at: string | null
}

const ASSERTION_COLUMNS = `assertion_id, species_id, structure_id, specimen_id, predicate,
  value_num, value_num_su, value_text, value_json, unit, value_kind, value_status,
  provenance_kind, method, conditions_json, is_preferred, superseded_by, note, created_at`

const REFERENCE_COLUMNS = 'reference_id, doi, citation_text, url, used_for, accessed_at'

function toJson(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value)
}

function toAssertion(row: AssertionRow): Assertion {
  return {
    assertionId: row.assertion_id,
    speciesId: row.species_id,
    structureId: row.structure_id,
    specimenId: row.specimen_id,
    predicate: row.predicate,
    valueNum: row.value_num,
    valueNumSu: row.value_num_su,
    valueText: row.value_text,
    valueJson: row.value_json,
    unit: row.unit,
    valueKind: row.value_kind as ValueKind,
    valueStatus: row.value_status as ValueStatus,
    provenanceKind: row.provenance_kind as ProvenanceKind,
    method: row.method,
    conditionsJson: row.conditions_json,
    isPreferred: row.is_preferred === 1,
    supersededBy: row.superseded_by,
    note: row.note,
    createdAt: row.created_at,
  }
}

// Only the fields SourceRef actually carries are stored. reference_type stays
// NULL: assigning journal_article/book/database would be a classification the
// project data does not record, and decomposing citation_text into structured
// bibliographic fields would mean parsing prose and inventing values.
function toReference(row: ReferenceRow): SourceRef {
  const ref: SourceRef = { id: row.reference_id, citation: row.citation_text, usedFor: row.used_for }
  if (row.url !== null) ref.url = row.url
  if (row.doi !== null) ref.doi = row.doi
  if (row.accessed_at !== null) ref.accessed = row.accessed_at
  return ref
}

export function createAssertionRepository(db: Database): AssertionRepository {
  const raw = db.raw

  const insertAssertion = raw.prepare(
    `INSERT INTO assertion (${ASSERTION_COLUMNS})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const selectAssertion = raw.prepare(
    `SELECT ${ASSERTION_COLUMNS} FROM assertion WHERE assertion_id = ?`,
  )
  const selectBySpecies = raw.prepare(
    `SELECT ${ASSERTION_COLUMNS} FROM assertion WHERE species_id = ? ORDER BY assertion_id`,
  )
  const selectByStructure = raw.prepare(
    `SELECT ${ASSERTION_COLUMNS} FROM assertion WHERE structure_id = ? ORDER BY assertion_id`,
  )
  const selectBySpecimen = raw.prepare(
    `SELECT ${ASSERTION_COLUMNS} FROM assertion WHERE specimen_id = ? ORDER BY assertion_id`,
  )
  const insertEvidence = raw.prepare(
    `INSERT INTO assertion_evidence (assertion_id, reference_id, evidence_role, locator, quote)
     VALUES (?, ?, ?, ?, ?)`,
  )
  const selectEvidence = raw.prepare(
    `SELECT assertion_id, reference_id, evidence_role, locator, quote
     FROM assertion_evidence WHERE assertion_id = ? ORDER BY reference_id, evidence_role`,
  )
  const insertReference = raw.prepare(
    `INSERT INTO reference (${REFERENCE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(reference_id) DO UPDATE SET
       doi = excluded.doi, citation_text = excluded.citation_text, url = excluded.url,
       used_for = excluded.used_for, accessed_at = excluded.accessed_at`,
  )
  const selectReference = raw.prepare(
    `SELECT ${REFERENCE_COLUMNS} FROM reference WHERE reference_id = ?`,
  )
  const selectAllReferences = raw.prepare(
    `SELECT ${REFERENCE_COLUMNS} FROM reference ORDER BY reference_id`,
  )

  return {
    createAssertion(input: AssertionInput): Assertion {
      const createdAt = new Date().toISOString()
      const valueJson = toJson(input.valueJson)
      const conditionsJson = toJson(input.conditionsJson)
      const isPreferred = input.isPreferred ?? false
      const assertion: Assertion = {
        assertionId: input.assertionId,
        speciesId: input.speciesId ?? null,
        structureId: input.structureId ?? null,
        specimenId: input.specimenId ?? null,
        predicate: input.predicate,
        valueNum: input.valueNum ?? null,
        valueNumSu: input.valueNumSu ?? null,
        valueText: input.valueText ?? null,
        valueJson,
        unit: input.unit ?? null,
        valueKind: input.valueKind,
        valueStatus: input.valueStatus,
        provenanceKind: input.provenanceKind,
        method: input.method ?? null,
        conditionsJson,
        isPreferred,
        supersededBy: input.supersededBy ?? null,
        note: input.note ?? null,
        createdAt,
      }
      insertAssertion.run(
        assertion.assertionId,
        assertion.speciesId,
        assertion.structureId,
        assertion.specimenId,
        assertion.predicate,
        assertion.valueNum,
        assertion.valueNumSu,
        assertion.valueText,
        assertion.valueJson,
        assertion.unit,
        assertion.valueKind,
        assertion.valueStatus,
        assertion.provenanceKind,
        assertion.method,
        assertion.conditionsJson,
        assertion.isPreferred ? 1 : 0,
        assertion.supersededBy,
        assertion.note,
        assertion.createdAt,
      )
      return assertion
    },

    getAssertion(assertionId: string): Assertion | null {
      const row = selectAssertion.get(assertionId) as unknown as AssertionRow | undefined
      return row ? toAssertion(row) : null
    },

    listAssertions(subject): Assertion[] {
      const key = subject.speciesId ?? subject.structureId ?? subject.specimenId
      if (key === undefined) return []
      const stmt = subject.speciesId
        ? selectBySpecies
        : subject.structureId
          ? selectByStructure
          : selectBySpecimen
      return (stmt.all(key) as unknown as AssertionRow[]).map(toAssertion)
    },

    addEvidence(input: EvidenceInput): void {
      insertEvidence.run(
        input.assertionId,
        input.referenceId,
        input.evidenceRole,
        input.locator ?? null,
        input.quote ?? null,
      )
    },

    listEvidence(assertionId: string): EvidenceInput[] {
      return (selectEvidence.all(assertionId) as unknown as EvidenceRow[]).map((row) => ({
        assertionId: row.assertion_id,
        referenceId: row.reference_id,
        evidenceRole: row.evidence_role as EvidenceRole,
        locator: row.locator,
        quote: row.quote,
      }))
    },

    upsertReference(ref: SourceRef): void {
      insertReference.run(
        ref.id,
        ref.doi ?? null,
        ref.citation,
        ref.url ?? null,
        ref.usedFor,
        ref.accessed ?? null,
      )
    },

    getReference(referenceId: string): SourceRef | null {
      const row = selectReference.get(referenceId) as unknown as ReferenceRow | undefined
      return row ? toReference(row) : null
    },

    listReferences(): SourceRef[] {
      return (selectAllReferences.all() as unknown as ReferenceRow[]).map(toReference)
    },

    seedReferences(refs: readonly SourceRef[]): number {
      return db.transaction(() => {
        for (const ref of refs) {
          insertReference.run(
            ref.id,
            ref.doi ?? null,
            ref.citation,
            ref.url ?? null,
            ref.usedFor,
            ref.accessed ?? null,
          )
        }
        return refs.length
      })
    },
  }
}