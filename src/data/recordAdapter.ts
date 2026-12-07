import type { MineralRecord, StructureData } from '../types/mineral'
import type { ValidationRunRecord } from '../lib/validationRun'
import { parseCif } from '../lib/cif'
import { projectValidationReport } from '../lib/validationRun'
import { deriveFormula } from './library'
import type { CuratedOverlay } from './curatedOverlay'

// Structural, not `Repository`/`ValidationRepository`: importing those types
// pulls src/db into the browser typecheck program, which has no node:* types.
// These are the only two reads the projection needs.
export interface ProjectionDeps {
  repo: { getStructure(structureId: string): Promise<StructureData | null> }
  validation: { getLatestRun(structureId: string): ValidationRunRecord | null }
}

const IMPORT_ACCENT = '#c084fc'

// Reconstructs the application record from the stored artifact plus a curated
// overlay. The structure side is re-derived by parseCif from the content-
// addressed artifact, so no derived cell data is stored and nothing is invented.
//
// A missing validation run is an error, never a silent pass: presenting an
// unvalidated structure as validated would violate the scientific-integrity rule.
export async function projectToMineralRecord(
  deps: ProjectionDeps,
  speciesId: string | null,
  structureId: string,
  curated: CuratedOverlay | null,
): Promise<MineralRecord> {
  const structure = await deps.repo.getStructure(structureId)
  if (!structure) throw new Error(`Unknown structure: ${structureId}`)

  const run = deps.validation.getLatestRun(structureId)
  if (!run) {
    throw new Error(
      `Structure ${structureId} has no validation run; refusing to project an unvalidated record.`,
    )
  }
  structure.validation = projectValidationReport(run)

  if (curated) {
    return {
      schemaVersion: '1.0.0',
      id: curated.recordId,
      name: curated.name,
      formula: curated.formula,
      accent: curated.accent,
      bundled: curated.bundled,
      structure,
      properties: curated.properties,
      raman: curated.raman,
      geology: curated.geology,
      sources: [...curated.sources],
    }
  }

  // speciesId is deliberately not used to derive a name or formula: a species row
  // is a thin identity anchor with no name column, and inventing one from it would
  // be taxonomy the project data does not record. The label and formula are
  // re-derived from the artifact with the same functions recordFromCif uses.
  const parsed = parseCif(structure.rawCif, structure.provenance.fileName ?? structureId)
  const name =
    parsed.meta.mineralName?.trim() ||
    (structure.provenance.fileName ?? '')
      .replace(/\.cif$/i, '')
      .replace(/[_-]+/g, ' ') ||
    `Imported ${structure.spaceGroupName}`
  const { formula } = deriveFormula(structure, parsed.meta.formulaSum)

  return {
    schemaVersion: '1.0.0',
    id: structureId,
    name,
    formula,
    accent: IMPORT_ACCENT,
    bundled: false,
    structure,
    properties: null,
    raman: null,
    geology: null,
    sources: [],
  }
}