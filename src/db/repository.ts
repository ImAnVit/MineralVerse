import { parseCif } from '../lib/cif'
import type { CrystalSystem, Provenance, ProvenanceKind, StructureData } from '../types/mineral'
import type { ArtifactStore } from './artifacts'
import type { Database } from './database'

// Identifies the derivation that produced the stored site index. The expanded
// unit cell is never stored; it is re-derived from the artifact by parseCif.
export const DERIVATION_VERSION = 'parseCif/p1.5'

export interface SpeciesInput {
  speciesId: string
  slug: string
  notes?: string | null
}

export interface Species {
  speciesId: string
  slug: string
  createdAt: string
  notes: string | null
}

export interface StructureSummary {
  structureId: string
  speciesId: string | null
  sourceFileSha256: string
  spaceGroupItNumber: number | null
  spaceGroupHm: string
  crystalSystem: CrystalSystem
  provenanceKind: ProvenanceKind
  importedAt: string | null
}

export interface ImportStructureInput {
  structureId: string
  speciesId?: string | null
  structure: StructureData
  sourceDatabase?: string | null
}

export interface Repository {
  createSpecies(input: SpeciesInput): Species
  getSpecies(speciesId: string): Species | null
  listSpecies(): Species[]
  deleteSpecies(speciesId: string): void
  importStructure(input: ImportStructureInput): Promise<StructureSummary>
  getStructure(structureId: string): Promise<StructureData | null>
  listStructures(): StructureSummary[]
  setStructureSpecies(structureId: string, speciesId: string | null): void
  deleteStructure(structureId: string): void
  verifyArtifact(sha256: string): Promise<boolean>
}

interface SpeciesRow {
  species_id: string
  slug: string
  created_at: string
  notes: string | null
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

interface StructureRow extends SummaryRow {
  z: number | null
  conditions_raw: string | null
  density_diffraction: number | null
  density_measured: number | null
  provenance_source: string
  provenance_detail: string | null
  provenance_reference_id: string | null
  provenance_sha256: string | null
  original_filename: string | null
  source_url: string | null
  source_record_id: string | null
  source_revision_date: string | null
  retrieved_at: string | null
  license_text: string | null
}

// File-level provenance claims. Identical bytes must carry identical claims;
// a disagreement is surfaced rather than resolved by silent overwrite.
const FILE_CLAIMS = [
  'original_filename',
  'source_url',
  'source_record_id',
  'source_revision_date',
  'retrieved_at',
  'license_text',
] as const

function provenanceFromRow(row: StructureRow): Provenance {
  const provenance: Provenance = {
    kind: row.provenance_kind as ProvenanceKind,
    source: row.provenance_source,
  }
  if (row.provenance_reference_id !== null) provenance.referenceId = row.provenance_reference_id
  if (row.provenance_detail !== null) provenance.detail = row.provenance_detail
  if (row.retrieved_at !== null) provenance.accessed = row.retrieved_at
  if (row.original_filename !== null) provenance.fileName = row.original_filename
  if (row.provenance_sha256 !== null) provenance.sha256 = row.provenance_sha256
  if (row.source_url !== null) provenance.sourceUrl = row.source_url
  if (row.source_record_id !== null) provenance.sourceId = row.source_record_id
  if (row.source_revision_date !== null) provenance.retrieved = row.source_revision_date
  if (row.imported_at !== null) provenance.imported = row.imported_at
  if (row.license_text !== null) provenance.license = row.license_text
  return provenance
}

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

export function createRepository(db: Database, artifacts: ArtifactStore): Repository {
  const raw = db.raw

  const insertSpecies = raw.prepare(
    'INSERT INTO mineral_species (species_id, slug, created_at, notes) VALUES (?, ?, ?, ?)',
  )
  const selectSpecies = raw.prepare('SELECT * FROM mineral_species WHERE species_id = ?')
  const selectAllSpecies = raw.prepare('SELECT * FROM mineral_species ORDER BY species_id')
  const deleteSpeciesStmt = raw.prepare('DELETE FROM mineral_species WHERE species_id = ?')

  const insertSourceFile = raw.prepare(
    `INSERT INTO source_file (
       sha256, storage_key, original_filename, media_type, format, byte_size,
       source_url, source_database, source_record_id, source_revision_date, retrieved_at, license_text
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const selectSourceFile = raw.prepare('SELECT * FROM source_file WHERE sha256 = ?')

  const insertStructure = raw.prepare(
    `INSERT INTO crystal_structure (
       structure_id, species_id, source_file_sha256, space_group_it_number, space_group_hm,
       crystal_system, a, b, c, alpha, beta, gamma, z, conditions_raw,
       density_diffraction, density_measured, symmetry_operations,
       provenance_kind, provenance_source, provenance_detail, provenance_reference_id,
       provenance_sha256, imported_at, derivation_version
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const selectStructure = raw.prepare(
    `SELECT s.*, f.original_filename, f.source_url, f.source_record_id,
            f.source_revision_date, f.retrieved_at, f.license_text
     FROM crystal_structure s
     JOIN source_file f ON f.sha256 = s.source_file_sha256
     WHERE s.structure_id = ?`,
  )
  const selectAllStructures = raw.prepare(
    `SELECT structure_id, species_id, source_file_sha256, space_group_it_number,
            space_group_hm, crystal_system, provenance_kind, imported_at
     FROM crystal_structure ORDER BY structure_id`,
  )
  const updateSpeciesAssignment = raw.prepare(
    'UPDATE crystal_structure SET species_id = ? WHERE structure_id = ?',
  )
  const deleteStructureStmt = raw.prepare('DELETE FROM crystal_structure WHERE structure_id = ?')

  const insertSite = raw.prepare(
    `INSERT INTO structure_site (
       structure_id, ordinal, label, element, fract_x, fract_y, fract_z, occupancy,
       wyckoff_symbol, u11, u22, u33, u12, u13, u23
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )

  return {
    createSpecies(input: SpeciesInput): Species {
      const createdAt = new Date().toISOString()
      const notes = input.notes ?? null
      insertSpecies.run(input.speciesId, input.slug, createdAt, notes)
      return { speciesId: input.speciesId, slug: input.slug, createdAt, notes }
    },

    getSpecies(speciesId: string): Species | null {
      const row = selectSpecies.get(speciesId) as unknown as SpeciesRow | undefined
      if (!row) return null
      return {
        speciesId: row.species_id,
        slug: row.slug,
        createdAt: row.created_at,
        notes: row.notes,
      }
    },

    listSpecies(): Species[] {
      const rows = selectAllSpecies.all() as unknown as SpeciesRow[]
      return rows.map((row) => ({
        speciesId: row.species_id,
        slug: row.slug,
        createdAt: row.created_at,
        notes: row.notes,
      }))
    },

    deleteSpecies(speciesId: string): void {
      deleteSpeciesStmt.run(speciesId)
    },

    async importStructure(input: ImportStructureInput): Promise<StructureSummary> {
      const { structure, structureId } = input
      const provenance = structure.provenance
      const artifact = await artifacts.put(new TextEncoder().encode(structure.rawCif))
      const speciesId = input.speciesId ?? null

      const claims = {
        original_filename: provenance.fileName ?? null,
        source_url: provenance.sourceUrl ?? null,
        source_record_id: provenance.sourceId ?? null,
        source_revision_date: provenance.retrieved ?? null,
        retrieved_at: provenance.accessed ?? null,
        license_text: provenance.license ?? null,
      }

      db.transaction(() => {
        const existing = selectSourceFile.get(artifact.sha256) as unknown as
          | Record<string, string | null>
          | undefined
        if (existing) {
          for (const field of FILE_CLAIMS) {
            if (existing[field] !== claims[field]) {
              throw new Error(
                `Source file ${artifact.sha256} already records a different ${field} ` +
                  `(${JSON.stringify(existing[field])} vs ${JSON.stringify(claims[field])}); ` +
                  'refusing to discard the existing claim.',
              )
            }
          }
        } else {
          insertSourceFile.run(
            artifact.sha256,
            artifact.storageKey,
            claims.original_filename,
            'chemical/x-cif',
            'cif',
            artifact.byteSize,
            claims.source_url,
            input.sourceDatabase ?? null,
            claims.source_record_id,
            claims.source_revision_date,
            claims.retrieved_at,
            claims.license_text,
          )
        }

        insertStructure.run(
          structureId,
          speciesId,
          artifact.sha256,
          structure.spaceGroupNumber,
          structure.spaceGroupName,
          structure.crystalSystem,
          structure.lattice.a,
          structure.lattice.b,
          structure.lattice.c,
          structure.lattice.alpha,
          structure.lattice.beta,
          structure.lattice.gamma,
          structure.z,
          structure.conditions,
          structure.densityDiffraction,
          structure.densityMeasured,
          JSON.stringify(structure.symmetryOperations),
          provenance.kind,
          provenance.source,
          provenance.detail ?? null,
          provenance.referenceId ?? null,
          provenance.sha256 ?? null,
          provenance.imported ?? null,
          DERIVATION_VERSION,
        )

        for (const [ordinal, site] of structure.sites.entries()) {
          const u = site.uij
          insertSite.run(
            structureId,
            ordinal,
            site.label,
            site.element,
            site.fract[0],
            site.fract[1],
            site.fract[2],
            site.occupancy,
            site.wyckoff,
            u ? u[0] : null,
            u ? u[1] : null,
            u ? u[2] : null,
            u ? u[3] : null,
            u ? u[4] : null,
            u ? u[5] : null,
          )
        }
      })

      return {
        structureId,
        speciesId,
        sourceFileSha256: artifact.sha256,
        spaceGroupItNumber: structure.spaceGroupNumber,
        spaceGroupHm: structure.spaceGroupName,
        crystalSystem: structure.crystalSystem,
        provenanceKind: provenance.kind,
        importedAt: provenance.imported ?? null,
      }
    },

    async getStructure(structureId: string): Promise<StructureData | null> {
      const row = selectStructure.get(structureId) as unknown as StructureRow | undefined
      if (!row) return null
      const sha256 = row.source_file_sha256
      const bytes = await artifacts.read(sha256)
      if (!bytes) {
        throw new Error(`Artifact ${sha256} for structure ${structureId} is missing from the store.`)
      }
      if (!(await artifacts.verify(sha256))) {
        throw new Error(
          `Artifact ${sha256} for structure ${structureId} failed SHA-256 integrity verification.`,
        )
      }
      const parsed = parseCif(new TextDecoder().decode(bytes), row.original_filename ?? structureId)
      if (!parsed.structure) {
        throw new Error(
          `Stored artifact ${sha256} no longer parses: ${parsed.report.errors.join('; ')}`,
        )
      }
      parsed.structure.provenance = provenanceFromRow(row)
      // Reported metadata is accessioned verbatim, so a stored null means "absent
      // from the record" and must not be refilled from the artifact.
      parsed.structure.z = row.z
      parsed.structure.conditions = row.conditions_raw
      parsed.structure.densityDiffraction = row.density_diffraction
      parsed.structure.densityMeasured = row.density_measured
      return parsed.structure
    },

    listStructures(): StructureSummary[] {
      const rows = selectAllStructures.all() as unknown as SummaryRow[]
      return rows.map(toSummary)
    },

    setStructureSpecies(structureId: string, speciesId: string | null): void {
      const result = updateSpeciesAssignment.run(speciesId, structureId)
      if (result.changes === 0) throw new Error(`Unknown structure: ${structureId}`)
    },

    deleteStructure(structureId: string): void {
      deleteStructureStmt.run(structureId)
    },

    verifyArtifact(sha256: string): Promise<boolean> {
      return artifacts.verify(sha256)
    },
  }
}