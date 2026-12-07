import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from './database'
import { createArtifactStore } from './artifacts'
import { createRepository, type Repository } from './repository'
import { createSpeciesRepository, SYMMETRIC_KINDS, type SpeciesRepository } from './species'
import { parseCif } from '../lib/cif'
import type { StructureData } from '../types/mineral'

const CIF_DIR = join(__dirname, '../lib/__fixtures__/cif')
const dirs: string[] = []
const dbs: Database[] = []

interface Harness {
  db: Database
  repo: Repository
  species: SpeciesRepository
}

async function harness(): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), 'mv-species-'))
  dirs.push(dir)
  const db = await openDatabase(join(dir, 'test.sqlite'))
  dbs.push(db)
  const repo = createRepository(db, createArtifactStore(join(dir, 'artifacts')))
  return { db, repo, species: createSpeciesRepository(db, repo) }
}

afterEach(() => {
  for (const db of dbs.splice(0)) db.close()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function fixture(name: string): StructureData {
  const text = readFileSync(join(CIF_DIR, name), 'utf8')
  const result = parseCif(text, name)
  if (!result.structure) throw new Error(`${name} failed to parse`)
  return result.structure
}

const QUARTZ = 'quartz-9000775.cif'
const RUTILE = 'rutile-9004141.cif'

describe('multiple structures per species', () => {
  it('keeps two determinations of one species independent', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    const list = h.species.listStructuresBySpecies('sp-quartz')
    expect(list.map((s) => s.structureId)).toEqual(['st-a', 'st-b'])
    expect((await h.repo.getStructure('st-a'))?.rawCif).toBe((await h.repo.getStructure('st-b'))?.rawCif)
    expect(h.repo.listStructures().length).toBe(2)
  })

  it('does not merge determinations that share a formula and space group', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    expect(h.species.listStructuresBySpecies('sp-quartz').length).toBe(2)
    expect(h.repo.getSpecies('sp-quartz')).not.toBeNull()
  })

  it('preserves source-specific provenance on each determination', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    const a = fixture(QUARTZ)
    a.provenance = { ...a.provenance, source: 'Study A', detail: 'Refinement at 298 K.' }
    const b = fixture(QUARTZ)
    b.provenance = { ...b.provenance, source: 'Study B', detail: 'Refinement at 573 K.' }
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: a })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-quartz', structure: b })
    expect((await h.repo.getStructure('st-a'))?.provenance.source).toBe('Study A')
    expect((await h.repo.getStructure('st-b'))?.provenance.source).toBe('Study B')
  })

  it('returns an empty list for a species with no structures', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-empty', slug: 'empty' })
    expect(h.species.listStructuresBySpecies('sp-empty')).toEqual([])
  })

  it('returns an empty list for an unknown species', async () => {
    const h = await harness()
    expect(h.species.listStructuresBySpecies('sp-nope')).toEqual([])
  })
})

describe('unassigned structures stay valid', () => {
  it('imports with species_id NULL and never auto-assigns', async () => {
    const h = await harness()
    const summary = await h.repo.importStructure({ structureId: 'st-1', structure: fixture(QUARTZ) })
    expect(summary.speciesId).toBeNull()
    expect(h.species.listUnassignedStructures().map((s) => s.structureId)).toEqual(['st-1'])
    expect(h.repo.listSpecies()).toEqual([])
  })

  it('does not create a species from a filename that looks like a mineral name', async () => {
    const h = await harness()
    const s = fixture(QUARTZ)
    s.provenance = { ...s.provenance, fileName: 'quartz.cif' }
    await h.repo.importStructure({ structureId: 'st-1', structure: s })
    expect(h.repo.listSpecies()).toEqual([])
    expect(h.species.listStructuresBySpecies('sp-quartz')).toEqual([])
  })

  it('assigns only when explicitly asked', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-1', structure: fixture(QUARTZ) })
    expect(h.species.listUnassignedStructures().length).toBe(1)
    h.species.assignSpecies('st-1', 'sp-quartz')
    expect(h.species.listUnassignedStructures()).toEqual([])
    expect(h.species.listStructuresBySpecies('sp-quartz').map((s) => s.structureId)).toEqual(['st-1'])
  })

  it('unassigns without deleting the structure', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-1', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    h.species.unassignSpecies('st-1')
    expect(h.species.listUnassignedStructures().map((s) => s.structureId)).toEqual(['st-1'])
    expect(await h.repo.getStructure('st-1')).not.toBeNull()
  })

  it('rejects assignment to an unknown species and leaves the structure unassigned', async () => {
    const h = await harness()
    await h.repo.importStructure({ structureId: 'st-1', structure: fixture(QUARTZ) })
    expect(() => h.species.assignSpecies('st-1', 'sp-nope')).toThrow(/Unknown species/)
    expect(h.species.listUnassignedStructures().map((s) => s.structureId)).toEqual(['st-1'])
  })

  it('rejects assignment of an unknown structure', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    expect(() => h.species.assignSpecies('st-nope', 'sp-quartz')).toThrow(/Unknown structure/)
  })
})

describe('preferred structure selection (D15)', () => {
  it('returns null when no structure is flagged', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    expect(h.species.getPreferredStructure('sp-quartz')).toBeNull()
  })

  it('selects the explicitly flagged structure, not the first or the newest', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    h.species.setPreferredStructure('sp-quartz', 'st-b')
    expect(h.species.getPreferredStructure('sp-quartz')?.structureId).toBe('st-b')
  })

  it('moves the flag rather than accumulating two preferred structures', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    h.species.setPreferredStructure('sp-quartz', 'st-a')
    h.species.setPreferredStructure('sp-quartz', 'st-b')
    const flagged = h.db.raw
      .prepare('SELECT structure_id FROM crystal_structure WHERE species_id = ? AND is_preferred = 1')
      .all('sp-quartz')
    expect(flagged).toEqual([{ structure_id: 'st-b' }])
  })

  it('rejects flagging a structure that belongs to another species', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    h.repo.createSpecies({ speciesId: 'sp-rutile', slug: 'rutile' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    await h.repo.importStructure({ structureId: 'st-b', speciesId: 'sp-rutile', structure: fixture(RUTILE) })
    expect(() => h.species.setPreferredStructure('sp-quartz', 'st-b')).toThrow(/belongs to/)
    expect(h.species.getPreferredStructure('sp-quartz')).toBeNull()
  })

  it('rejects flagging an unassigned structure', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', structure: fixture(QUARTZ) })
    expect(() => h.species.setPreferredStructure('sp-quartz', 'st-a')).toThrow(/not assigned/)
  })

  it('clears the flag when the preferred structure is unassigned', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await h.repo.importStructure({ structureId: 'st-a', speciesId: 'sp-quartz', structure: fixture(QUARTZ) })
    h.species.setPreferredStructure('sp-quartz', 'st-a')
    h.species.unassignSpecies('st-a')
    expect(h.species.getPreferredStructure('sp-quartz')).toBeNull()
  })
})

describe('species relations', () => {
  it('derives is_symmetric from the kind instead of accepting a caller guess', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    h.repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    const symmetric = h.species.createRelation({ relationId: 'rel-1', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'series_with' })
    const directed = h.species.createRelation({ relationId: 'rel-2', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of' })
    expect(symmetric.isSymmetric).toBe(true)
    expect(directed.isSymmetric).toBe(false)
    expect(SYMMETRIC_KINDS).toEqual(['solid_solution_with', 'series_with'])
  })

  it('lists relations touching a species from either side', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    h.repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    h.repo.createSpecies({ speciesId: 'sp-c', slug: 'c' })
    h.species.createRelation({ relationId: 'rel-1', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of' })
    h.species.createRelation({ relationId: 'rel-2', fromSpeciesId: 'sp-c', toSpeciesId: 'sp-a', relationKind: 'endmember_of' })
    expect(h.species.listRelations('sp-a').map((r) => r.relationId)).toEqual(['rel-1', 'rel-2'])
    expect(h.species.listRelations('sp-b').map((r) => r.relationId)).toEqual(['rel-1'])
  })

  it('returns null for an unknown relation and deletes cleanly', async () => {
    const h = await harness()
    expect(h.species.getRelation('rel-nope')).toBeNull()
    h.repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    h.repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    h.species.createRelation({ relationId: 'rel-1', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of', note: 'Curatorial.' })
    expect(h.species.getRelation('rel-1')?.note).toBe('Curatorial.')
    h.species.deleteRelation('rel-1')
    expect(h.species.getRelation('rel-1')).toBeNull()
  })

  it('rejects a duplicate relation and leaves the original intact', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    h.repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    h.species.createRelation({ relationId: 'rel-1', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of', note: 'First.' })
    expect(() =>
      h.species.createRelation({ relationId: 'rel-2', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of' }),
    ).toThrow(/UNIQUE/)
    expect(h.species.getRelation('rel-1')?.note).toBe('First.')
    expect(h.species.listRelations('sp-a').length).toBe(1)
  })

  it('cascades relations when a species is deleted', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    h.repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    h.species.createRelation({ relationId: 'rel-1', fromSpeciesId: 'sp-a', toSpeciesId: 'sp-b', relationKind: 'polymorph_of' })
    h.repo.deleteSpecies('sp-a')
    expect(h.species.getRelation('rel-1')).toBeNull()
  })

  it('seeds no relations, because D6 is unresolved', async () => {
    const h = await harness()
    h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    expect(h.species.listRelations('sp-quartz')).toEqual([])
  })
})