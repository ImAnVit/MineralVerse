import type { CrystalSystem, ProvenanceKind } from '../types/mineral'
import type { Database } from './database'
import type { Repository, StructureSummary } from './repository'

export type RelationKind =
  | 'polymorph_of'
  | 'endmember_of'
  | 'solid_solution_with'
  | 'series_with'
  | 'variety_of'

// B.3 #2: only these two kinds are symmetric. Derived here, never accepted from
// a caller, so a stored relation cannot contradict the approved vocabulary.
export const SYMMETRIC_KINDS: readonly RelationKind[] = ['solid_solution_with', 'series_with']

export interface SpeciesRelation {
  relationId: string
  fromSpeciesId: string
  toSpeciesId: string
  relationKind: RelationKind
  isSymmetric: boolean
  note: string | null
}

export interface RelationInput {
  relationId: string
  fromSpeciesId: string
  toSpeciesId: string
  relationKind: RelationKind
  note?: string | null
}

export interface SpeciesRepository {
  listStructuresBySpecies(speciesId: string): StructureSummary[]
  listUnassignedStructures(): StructureSummary[]
  assignSpecies(structureId: string, speciesId: string): void
  unassignSpecies(structureId: string): void
  setPreferredStructure(speciesId: string, structureId: string): void
  getPreferredStructure(speciesId: string): StructureSummary | null
  createRelation(input: RelationInput): SpeciesRelation
  getRelation(relationId: string): SpeciesRelation | null
  listRelations(speciesId: string): SpeciesRelation[]
  deleteRelation(relationId: string): void
}

interface SummaryRow {
  structure_id: string
  species_id: string | null
  source_file_sha256: string
  space_group_it_number: number | null
  space_group_hm: string
  crystal_system: string
  provenance_kind: string
  imported_at: string | null
}

interface RelationRow {
  relation_id: string
  from_species_id: string
  to_species_id: string
  relation_kind: string
  is_symmetric: number
  note: string | null
}

const SUMMARY_COLUMNS = `structure_id, species_id, source_file_sha256, space_group_it_number,
  space_group_hm, crystal_system, provenance_kind, imported_at`

function toSummary(row: SummaryRow): StructureSummary {
  return {
    structureId: row.structure_id,
    speciesId: row.species_id,
    sourceFileSha256: row.source_file_sha256,
    spaceGroupItNumber: row.space_group_it_number,
    spaceGroupHm: row.space_group_hm,
    crystalSystem: row.crystal_system as CrystalSystem,
    provenanceKind: row.provenance_kind as ProvenanceKind,
    importedAt: row.imported_at,
  }
}

function toRelation(row: RelationRow): SpeciesRelation {
  return {
    relationId: row.relation_id,
    fromSpeciesId: row.from_species_id,
    toSpeciesId: row.to_species_id,
    relationKind: row.relation_kind as RelationKind,
    isSymmetric: row.is_symmetric === 1,
    note: row.note,
  }
}

export function createSpeciesRepository(db: Database, repo: Repository): SpeciesRepository {
  const raw = db.raw

  const selectBySpecies = raw.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM crystal_structure WHERE species_id = ? ORDER BY structure_id`,
  )
  const selectUnassigned = raw.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM crystal_structure WHERE species_id IS NULL ORDER BY structure_id`,
  )
  const selectPreferred = raw.prepare(
    `SELECT ${SUMMARY_COLUMNS} FROM crystal_structure
     WHERE species_id = ? AND is_preferred = 1 ORDER BY structure_id LIMIT 1`,
  )
  const selectOwner = raw.prepare('SELECT species_id FROM crystal_structure WHERE structure_id = ?')
  const clearPreferredForSpecies = raw.prepare(
    'UPDATE crystal_structure SET is_preferred = 0 WHERE species_id = ?',
  )
  const clearPreferredForStructure = raw.prepare(
    'UPDATE crystal_structure SET is_preferred = 0 WHERE structure_id = ?',
  )
  const markPreferred = raw.prepare(
    'UPDATE crystal_structure SET is_preferred = 1 WHERE structure_id = ?',
  )
  const insertRelation = raw.prepare(
    `INSERT INTO species_relation
     (relation_id, from_species_id, to_species_id, relation_kind, is_symmetric, note)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
  const selectRelation = raw.prepare('SELECT * FROM species_relation WHERE relation_id = ?')
  const selectRelations = raw.prepare(
    'SELECT * FROM species_relation WHERE from_species_id = ? OR to_species_id = ? ORDER BY relation_id',
  )
  const deleteRelationStmt = raw.prepare('DELETE FROM species_relation WHERE relation_id = ?')

  return {
    listStructuresBySpecies(speciesId: string): StructureSummary[] {
      return (selectBySpecies.all(speciesId) as unknown as SummaryRow[]).map(toSummary)
    },

    listUnassignedStructures(): StructureSummary[] {
      return (selectUnassigned.all() as unknown as SummaryRow[]).map(toSummary)
    },

    assignSpecies(structureId: string, speciesId: string): void {
      if (!repo.getSpecies(speciesId)) throw new Error(`Unknown species: ${speciesId}`)
      repo.setStructureSpecies(structureId, speciesId)
    },

    unassignSpecies(structureId: string): void {
      const owner = selectOwner.get(structureId) as unknown as { species_id: string | null } | undefined
      if (!owner) throw new Error(`Unknown structure: ${structureId}`)
      db.transaction(() => {
        clearPreferredForStructure.run(structureId)
        repo.setStructureSpecies(structureId, null)
      })
    },

    setPreferredStructure(speciesId: string, structureId: string): void {
      const owner = selectOwner.get(structureId) as unknown as { species_id: string | null } | undefined
      if (!owner) throw new Error(`Unknown structure: ${structureId}`)
      if (owner.species_id === null) {
        throw new Error(`Structure ${structureId} is not assigned to a species; refusing to flag it.`)
      }
      if (owner.species_id !== speciesId) {
        throw new Error(`Structure ${structureId} belongs to ${owner.species_id}, not ${speciesId}.`)
      }
      db.transaction(() => {
        clearPreferredForSpecies.run(speciesId)
        markPreferred.run(structureId)
      })
    },

    getPreferredStructure(speciesId: string): StructureSummary | null {
      const row = selectPreferred.get(speciesId) as unknown as SummaryRow | undefined
      return row ? toSummary(row) : null
    },

    createRelation(input: RelationInput): SpeciesRelation {
      const isSymmetric = SYMMETRIC_KINDS.includes(input.relationKind) ? 1 : 0
      const note = input.note ?? null
      insertRelation.run(
        input.relationId,
        input.fromSpeciesId,
        input.toSpeciesId,
        input.relationKind,
        isSymmetric,
        note,
      )
      return {
        relationId: input.relationId,
        fromSpeciesId: input.fromSpeciesId,
        toSpeciesId: input.toSpeciesId,
        relationKind: input.relationKind,
        isSymmetric: isSymmetric === 1,
        note,
      }
    },

    getRelation(relationId: string): SpeciesRelation | null {
      const row = selectRelation.get(relationId) as unknown as RelationRow | undefined
      return row ? toRelation(row) : null
    },

    listRelations(speciesId: string): SpeciesRelation[] {
      return (selectRelations.all(speciesId, speciesId) as unknown as RelationRow[]).map(toRelation)
    },

    deleteRelation(relationId: string): void {
      deleteRelationStmt.run(relationId)
    },
  }
}