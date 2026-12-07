import { afterEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from './database'
import { createArtifactStore, type ArtifactStore } from './artifacts'
import { createRepository, type Repository } from './repository'
import { parseCif } from '../lib/cif'
import { buildQuartzRecord } from '../data/library'
import type { Provenance, StructureData } from '../types/mineral'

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

const dirs: string[] = []
const dbs: Database[] = []

interface Harness {
  db: Database
  artifacts: ArtifactStore
  repo: Repository
}

async function harness(): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), 'mv-repo-'))
  dirs.push(dir)
  const db = await openDatabase(join(dir, 'test.sqlite'))
  dbs.push(db)
  const artifacts = createArtifactStore(join(dir, 'artifacts'))
  return { db, artifacts, repo: createRepository(db, artifacts) }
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

const FULL_PROVENANCE: Provenance = {
  kind: 'literature',
  source: 'COD 9000775 · AMCSD 0000789',
  referenceId: 'levien1980',
  detail: 'Levien, Prewitt & Weidner (1980), American Mineralogist 65, 920–930.',
  accessed: '2026-11-11',
  fileName: 'quartz.cif',
  sha256: '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48',
  sourceUrl: 'https://www.crystallography.net/cod/9000775.html',
  sourceId: '9000775',
  retrieved: '2026-11-12',
  imported: '2026-11-13',
  license: 'The file may be used within the scientific community so long as proper attribution is given.',
}

describe('species CRUD', () => {
  it('creates and retrieves a species', async () => {
    const { repo } = await harness()
    const created = repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz', notes: 'curated' })
    expect(created).toEqual({
      speciesId: 'sp-quartz',
      slug: 'quartz',
      createdAt: created.createdAt,
      notes: 'curated',
    })
    expect(Number.isNaN(Date.parse(created.createdAt))).toBe(false)
    expect(repo.getSpecies('sp-quartz')).toEqual(created)
  })

  it('returns null for an unknown species', async () => {
    const { repo } = await harness()
    expect(repo.getSpecies('sp-nope')).toBeNull()
  })

  it('defaults notes to null', async () => {
    const { repo } = await harness()
    expect(repo.createSpecies({ speciesId: 'sp-1', slug: 'one' }).notes).toBeNull()
  })

  it('lists species in a stable order', async () => {
    const { repo } = await harness()
    repo.createSpecies({ speciesId: 'sp-b', slug: 'b' })
    repo.createSpecies({ speciesId: 'sp-a', slug: 'a' })
    expect(repo.listSpecies().map((s) => s.speciesId)).toEqual(['sp-a', 'sp-b'])
  })

  it('deletes a species', async () => {
    const { repo } = await harness()
    repo.createSpecies({ speciesId: 'sp-1', slug: 'one' })
    repo.deleteSpecies('sp-1')
    expect(repo.getSpecies('sp-1')).toBeNull()
  })

  it('refuses to delete a species that still has structures', async () => {
    const { repo, db } = await harness()
    repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await repo.importStructure({
      structureId: 'st-1',
      speciesId: 'sp-quartz',
      structure: fixture('quartz-9000775.cif'),
    })
    expect(() => repo.deleteSpecies('sp-quartz')).toThrow(/FOREIGN KEY/i)
    expect(count(db, 'mineral_species')).toBe(1)
  })

  it('never auto-assigns a species on import', async () => {
    const { repo } = await harness()
    const summary = await repo.importStructure({
      structureId: 'st-1',
      structure: fixture('anorthoclase-9000856.cif'),
    })
    expect(summary.speciesId).toBeNull()
    expect(repo.listSpecies()).toEqual([])
  })
})

describe('structure import', () => {
  it('writes the artifact, source file, structure and sites', async () => {
    const { repo, db, artifacts } = await harness()
    const structure = fixture('halite-9000629.cif')
    const summary = await repo.importStructure({ structureId: 'st-halite', structure })
    expect(summary.structureId).toBe('st-halite')
    expect(summary.sourceFileSha256).toMatch(/^[0-9a-f]{64}$/)
    expect(artifacts.has(summary.sourceFileSha256)).toBe(true)
    expect(count(db, 'source_file')).toBe(1)
    expect(count(db, 'crystal_structure')).toBe(1)
    expect(count(db, 'structure_site')).toBe(structure.sites.length)
  })

  it('records the reported cell, symmetry and density verbatim', async () => {
    const { repo, db } = await harness()
    const structure = fixture('gypsum-2300258.cif')
    await repo.importStructure({ structureId: 'st-gypsum', structure })
    const row = db.raw
      .prepare('SELECT * FROM crystal_structure WHERE structure_id = ?')
      .get('st-gypsum') as Record<string, unknown>
    expect(row.a).toBe(structure.lattice.a)
    expect(row.b).toBe(structure.lattice.b)
    expect(row.c).toBe(structure.lattice.c)
    expect(row.alpha).toBe(structure.lattice.alpha)
    expect(row.beta).toBe(structure.lattice.beta)
    expect(row.gamma).toBe(structure.lattice.gamma)
    expect(row.space_group_it_number).toBe(structure.spaceGroupNumber)
    expect(row.space_group_hm).toBe(structure.spaceGroupName)
    expect(row.crystal_system).toBe(structure.crystalSystem)
    expect(row.z).toBe(structure.z)
    expect(row.conditions_raw).toBe(structure.conditions)
    expect(row.density_diffraction).toBe(structure.densityDiffraction)
    expect(row.density_measured).toBe(structure.densityMeasured)
    expect(JSON.parse(row.symmetry_operations as string)).toEqual(structure.symmetryOperations)
    expect(row.derivation_version).toBeTruthy()
  })

  it('preserves site order, occupancy, Wyckoff symbol and ADPs', async () => {
    const { repo, db } = await harness()
    const structure = fixture('anorthoclase-9000856.cif')
    await repo.importStructure({ structureId: 'st-anorth', structure })
    const rows = db.raw
      .prepare('SELECT * FROM structure_site WHERE structure_id = ? ORDER BY ordinal')
      .all('st-anorth') as Record<string, unknown>[]
    expect(rows.length).toBe(structure.sites.length)
    for (const [i, row] of rows.entries()) {
      const site = structure.sites[i]
      expect(row.ordinal).toBe(i)
      expect(row.label).toBe(site.label)
      expect(row.element).toBe(site.element)
      expect(row.fract_x).toBe(site.fract[0])
      expect(row.fract_y).toBe(site.fract[1])
      expect(row.fract_z).toBe(site.fract[2])
      expect(row.occupancy).toBe(site.occupancy)
      expect(row.wyckoff_symbol).toBe(site.wyckoff)
      const uij = [row.u11, row.u22, row.u33, row.u12, row.u13, row.u23]
      expect(uij).toEqual(site.uij ?? [null, null, null, null, null, null])
    }
  })

  it('stores partial occupancy without collapsing it', async () => {
    const { repo, db } = await harness()
    const structure = fixture('anorthoclase-9000856.cif')
    await repo.importStructure({ structureId: 'st-anorth', structure })
    const partial = db.raw
      .prepare('SELECT COUNT(*) AS n FROM structure_site WHERE occupancy < 1')
      .get() as { n: number }
    expect(partial.n).toBe(structure.sites.filter((s) => s.occupancy < 1).length)
    expect(partial.n).toBeGreaterThan(0)
  })

  it('links two structures to one artifact when the same CIF is imported twice', async () => {
    const { repo, db, artifacts } = await harness()
    const structure = fixture('rutile-9004141.cif')
    const first = await repo.importStructure({ structureId: 'st-1', structure })
    const second = await repo.importStructure({ structureId: 'st-2', structure })
    expect(second.sourceFileSha256).toBe(first.sourceFileSha256)
    expect(count(db, 'source_file')).toBe(1)
    expect(count(db, 'crystal_structure')).toBe(2)
    expect(artifacts.has(first.sourceFileSha256)).toBe(true)
  })

  it('rejects a duplicate structure id', async () => {
    const { repo } = await harness()
    const structure = fixture('calcite-9000965.cif')
    await repo.importStructure({ structureId: 'st-1', structure })
    await expect(repo.importStructure({ structureId: 'st-1', structure })).rejects.toThrow(/UNIQUE/i)
  })

  it('rolls back every row when the species assignment is invalid', async () => {
    const { repo, db } = await harness()
    await expect(
      repo.importStructure({
        structureId: 'st-1',
        speciesId: 'sp-missing',
        structure: fixture('beryl-1010541.cif'),
      }),
    ).rejects.toThrow(/FOREIGN KEY/i)
    expect(count(db, 'source_file')).toBe(0)
    expect(count(db, 'crystal_structure')).toBe(0)
    expect(count(db, 'structure_site')).toBe(0)
  })

  it('refuses to silently overwrite conflicting file metadata for identical bytes', async () => {
    const { repo, db } = await harness()
    const structure = fixture('quartz-9000775.cif')
    const first: StructureData = {
      ...structure,
      provenance: { ...structure.provenance, fileName: 'first.cif' },
    }
    const second: StructureData = {
      ...structure,
      provenance: { ...structure.provenance, fileName: 'second.cif' },
    }
    await repo.importStructure({ structureId: 'st-1', structure: first })
    await expect(repo.importStructure({ structureId: 'st-2', structure: second })).rejects.toThrow(
      /original_filename|conflict/i,
    )
    expect(count(db, 'crystal_structure')).toBe(1)
  })
})

describe('StructureData round-trip', () => {
  for (const name of FIXTURES) {
    it(`${name} survives parse -> store -> read deep-equal`, async () => {
      const { repo } = await harness()
      const original = fixture(name)
      await repo.importStructure({ structureId: `st-${name}`, structure: original })
      const restored = await repo.getStructure(`st-${name}`)
      expect(restored).toEqual(original)
    })
  }

  it('re-derives the expanded unit cell identically, without storing it', async () => {
    const { repo, db } = await harness()
    const original = fixture('beryl-1010541.cif')
    await repo.importStructure({ structureId: 'st-beryl', structure: original })
    const restored = await repo.getStructure('st-beryl')
    expect(restored!.atoms).toEqual(original.atoms)
    expect(restored!.atoms.length).toBe(58)
    const tables = db.raw
      .prepare(`SELECT name FROM sqlite_master WHERE type='table'`)
      .all()
      .map((r) => (r as { name: string }).name)
    expect(tables).not.toContain('unit_cell_atom')
  })

  it('round-trips the bundled quartz record, including its curated provenance', async () => {
    const { repo } = await harness()
    const original = buildQuartzRecord().structure
    await repo.importStructure({ structureId: 'st-cod-9000775', structure: original })
    expect(await repo.getStructure('st-cod-9000775')).toEqual(original)
  })

  it('preserves all twelve provenance fields', async () => {
    const { repo } = await harness()
    const original: StructureData = {
      ...fixture('quartz-9000775.cif'),
      provenance: FULL_PROVENANCE,
    }
    await repo.importStructure({ structureId: 'st-full', structure: original })
    const restored = await repo.getStructure('st-full')
    expect(restored!.provenance).toEqual(FULL_PROVENANCE)
  })

  it('keeps absent provenance fields absent rather than inventing them', async () => {
    const { repo } = await harness()
    const original: StructureData = {
      ...fixture('beryl-1010541.cif'),
      provenance: { kind: 'unknown', source: 'CIF · beryl' },
    }
    await repo.importStructure({ structureId: 'st-min', structure: original })
    const restored = await repo.getStructure('st-min')
    expect(restored!.provenance).toEqual({ kind: 'unknown', source: 'CIF · beryl' })
    expect(Object.keys(restored!.provenance).sort()).toEqual(['kind', 'source'])
  })

  it('returns null for an unknown structure', async () => {
    const { repo } = await harness()
    expect(await repo.getStructure('st-nope')).toBeNull()
  })

  it('fails loudly when the artifact is missing', async () => {
    const { repo, artifacts } = await harness()
    const summary = await repo.importStructure({
      structureId: 'st-1',
      structure: fixture('halite-9000629.cif'),
    })
    rmSync(join(artifacts.root, summary.sourceFileSha256))
    await expect(repo.getStructure('st-1')).rejects.toThrow(/artifact/i)
  })

  it('fails loudly when the artifact no longer matches its SHA-256', async () => {
    const { repo, artifacts } = await harness()
    const summary = await repo.importStructure({
      structureId: 'st-1',
      structure: fixture('halite-9000629.cif'),
    })
    writeFileSync(join(artifacts.root, summary.sourceFileSha256), 'tampered')
    await expect(repo.getStructure('st-1')).rejects.toThrow(/integrity|sha-?256/i)
  })
})

describe('structure update and delete', () => {
  it('lists structures in a stable order', async () => {
    const { repo } = await harness()
    await repo.importStructure({ structureId: 'st-b', structure: fixture('halite-9000629.cif') })
    await repo.importStructure({ structureId: 'st-a', structure: fixture('calcite-9000965.cif') })
    expect(repo.listStructures().map((s) => s.structureId)).toEqual(['st-a', 'st-b'])
  })

  it('assigns a species through an explicit reviewed step', async () => {
    const { repo } = await harness()
    repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await repo.importStructure({ structureId: 'st-1', structure: fixture('quartz-9000775.cif') })
    repo.setStructureSpecies('st-1', 'sp-quartz')
    expect(repo.listStructures()[0].speciesId).toBe('sp-quartz')
  })

  it('clears a species assignment back to null', async () => {
    const { repo } = await harness()
    repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await repo.importStructure({
      structureId: 'st-1',
      speciesId: 'sp-quartz',
      structure: fixture('quartz-9000775.cif'),
    })
    repo.setStructureSpecies('st-1', null)
    expect(repo.listStructures()[0].speciesId).toBeNull()
  })

  it('rejects assigning an unknown species', async () => {
    const { repo } = await harness()
    await repo.importStructure({ structureId: 'st-1', structure: fixture('quartz-9000775.cif') })
    expect(() => repo.setStructureSpecies('st-1', 'sp-nope')).toThrow(/FOREIGN KEY/i)
  })

  it('rejects updating an unknown structure', async () => {
    const { repo } = await harness()
    expect(() => repo.setStructureSpecies('st-nope', null)).toThrow(/unknown structure/i)
  })

  it('deletes a structure and its sites but keeps the shared artifact', async () => {
    const { repo, db, artifacts } = await harness()
    const structure = fixture('rutile-9004141.cif')
    const a = await repo.importStructure({ structureId: 'st-1', structure })
    await repo.importStructure({ structureId: 'st-2', structure })
    repo.deleteStructure('st-1')
    expect(await repo.getStructure('st-1')).toBeNull()
    expect(count(db, 'crystal_structure')).toBe(1)
    expect(count(db, 'structure_site')).toBe(structure.sites.length)
    expect(count(db, 'source_file')).toBe(1)
    expect(artifacts.has(a.sourceFileSha256)).toBe(true)
    expect(await repo.getStructure('st-2')).toEqual(structure)
  })

  it('deleting an unknown structure is a no-op', async () => {
    const { repo, db } = await harness()
    expect(() => repo.deleteStructure('st-nope')).not.toThrow()
    expect(count(db, 'crystal_structure')).toBe(0)
  })
})

describe('durability across a full close and reopen', () => {
  it('reads back species, structure and artifact from disk in a new connection', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mv-reopen-'))
    dirs.push(dir)
    const dbPath = join(dir, 'test.sqlite')
    const artifactRoot = join(dir, 'artifacts')
    const original = fixture('quartz-9000775.cif')

    const first = await openDatabase(dbPath)
    const before = createRepository(first, createArtifactStore(artifactRoot))
    before.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
    await before.importStructure({
      structureId: 'st-quartz',
      speciesId: 'sp-quartz',
      structure: original,
    })
    const version = first.schemaVersion
    first.close()

    const second = await openDatabase(dbPath)
    dbs.push(second)
    const after = createRepository(second, createArtifactStore(artifactRoot))
    expect(second.schemaVersion).toBe(version)
    expect(after.getSpecies('sp-quartz')?.slug).toBe('quartz')
    expect(after.listStructures()[0].speciesId).toBe('sp-quartz')
    expect(await after.getStructure('st-quartz')).toEqual(original)
  })
})

describe('artifact verification through the repository', () => {
  it('verifies a stored artifact', async () => {
    const { repo } = await harness()
    const summary = await repo.importStructure({
      structureId: 'st-1',
      structure: fixture('quartz-9000775.cif'),
    })
    expect(await repo.verifyArtifact(summary.sourceFileSha256)).toBe(true)
  })

  it('reports false for an unknown artifact', async () => {
    const { repo } = await harness()
    expect(await repo.verifyArtifact('e'.repeat(64))).toBe(false)
  })
})

// quartz-9000775.cif reports Z = 3, "P = 100 kPa", density_diffrn = 2.646 and no
// measured density. The curated values below are markers, not mineral data.
const CURATED: Pick<
  StructureData,
  'z' | 'conditions' | 'densityDiffraction' | 'densityMeasured'
> = {
  z: 99,
  conditions: 'curated-conditions-marker',
  densityDiffraction: 9.999,
  densityMeasured: 8.888,
}

describe('curated structure metadata', () => {
  it('restores curated metadata without letting the row overwrite derived crystallography', async () => {
    const { repo, db } = await harness()
    const parsed = fixture('quartz-9000775.cif')
    await repo.importStructure({ structureId: 'st-curated', structure: { ...parsed, ...CURATED } })
    db.raw
      .prepare(
        `UPDATE crystal_structure
         SET a = 1, b = 2, c = 3, alpha = 4, beta = 5, gamma = 6,
             space_group_it_number = 1, space_group_hm = 'P 1', crystal_system = 'triclinic',
             symmetry_operations = '["x,y,z"]'
         WHERE structure_id = ?`,
      )
      .run('st-curated')

    const restored = await repo.getStructure('st-curated')
    expect(restored!.z).toBe(99)
    expect(restored!.conditions).toBe('curated-conditions-marker')
    expect(restored!.densityDiffraction).toBe(9.999)
    expect(restored!.densityMeasured).toBe(8.888)
    expect(restored!.lattice).toEqual({
      a: 4.916,
      b: 4.916,
      c: 5.4054,
      alpha: 90,
      beta: 90,
      gamma: 120,
    })
    expect(restored!.volume).toBe(113.131)
    expect(restored!.spaceGroupName).toBe('P 32 2 1')
    expect(restored!.spaceGroupNumber).toBe(154)
    expect(restored!.crystalSystem).toBe('trigonal')
    expect(restored!.symmetryOperations).toEqual(parsed.symmetryOperations)
    expect(restored!.sites).toEqual(parsed.sites)
    expect(restored!.atoms).toEqual(parsed.atoms)
    expect(restored!.rawCif).toBe(parsed.rawCif)
    expect(restored!.validation).toEqual(parsed.validation)
  })

  it('restores a curated null instead of refilling it from the CIF', async () => {
    const { repo } = await harness()
    const parsed = fixture('quartz-9000775.cif')
    expect(parsed.z).toBe(3)
    expect(parsed.conditions).toBe('P = 100 kPa')
    expect(parsed.densityDiffraction).toBe(2.646)
    await repo.importStructure({
      structureId: 'st-cleared',
      structure: { ...parsed, z: null, conditions: null, densityDiffraction: null },
    })

    const restored = await repo.getStructure('st-cleared')
    expect(restored!.z).toBeNull()
    expect(restored!.conditions).toBeNull()
    expect(restored!.densityDiffraction).toBeNull()
    expect(restored!.densityMeasured).toBeNull()
  })

  it('keeps a cleared measured density null even though the CIF reports one', async () => {
    const { repo } = await harness()
    const parsed = fixture('gypsum-I-5000039.cif')
    expect(parsed.densityMeasured).toBe(2.31)
    await repo.importStructure({
      structureId: 'st-gypsum-I',
      structure: { ...parsed, densityMeasured: null },
    })

    const restored = await repo.getStructure('st-gypsum-I')
    expect(restored!.densityMeasured).toBeNull()
    expect(restored!.densityDiffraction).toBeNull()
  })

  it('curating one reported field leaves the others exactly as parsed', async () => {
    const { repo } = await harness()
    const parsed = fixture('quartz-9000775.cif')
    expect(parsed.densityMeasured).toBeNull()
    await repo.importStructure({
      structureId: 'st-partial',
      structure: { ...parsed, densityMeasured: 8.888 },
    })

    const restored = await repo.getStructure('st-partial')
    expect(restored!.densityMeasured).toBe(8.888)
    expect(restored!.z).toBe(3)
    expect(restored!.conditions).toBe('P = 100 kPa')
    expect(restored!.densityDiffraction).toBe(2.646)
  })

  it('leaves every reported field absent when the CIF reports none', async () => {
    const { repo } = await harness()
    const parsed = fixture('gypsum-2300258.cif')
    await repo.importStructure({ structureId: 'st-gypsum', structure: parsed })

    const restored = await repo.getStructure('st-gypsum')
    expect(restored!.conditions).toBeNull()
    expect(restored!.densityDiffraction).toBeNull()
    expect(restored!.densityMeasured).toBeNull()
    expect(restored!.z).toBe(4)
    expect(restored).toEqual(parsed)
  })

  it('preserves curated metadata alongside the full provenance record', async () => {
    const { repo } = await harness()
    await repo.importStructure({
      structureId: 'st-both',
      structure: { ...fixture('quartz-9000775.cif'), ...CURATED, provenance: FULL_PROVENANCE },
    })

    const restored = await repo.getStructure('st-both')
    expect(restored!.provenance).toEqual(FULL_PROVENANCE)
    expect(restored!.z).toBe(99)
    expect(restored!.conditions).toBe('curated-conditions-marker')
    expect(restored!.densityDiffraction).toBe(9.999)
    expect(restored!.densityMeasured).toBe(8.888)
  })

  it('still rejects a tampered artifact when curated metadata is stored', async () => {
    const { repo, artifacts } = await harness()
    const summary = await repo.importStructure({
      structureId: 'st-tampered',
      structure: { ...fixture('quartz-9000775.cif'), ...CURATED },
    })
    writeFileSync(join(artifacts.root, summary.sourceFileSha256), 'tampered')
    await expect(repo.getStructure('st-tampered')).rejects.toThrow(/integrity|sha-?256/i)
  })

  it('reads curated metadata back from disk after a full close and reopen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'mv-curated-'))
    dirs.push(dir)
    const dbPath = join(dir, 'test.sqlite')
    const artifactRoot = join(dir, 'artifacts')

    const first = await openDatabase(dbPath)
    const before = createRepository(first, createArtifactStore(artifactRoot))
    await before.importStructure({
      structureId: 'st-curated',
      structure: { ...fixture('quartz-9000775.cif'), ...CURATED },
    })
    first.close()

    const second = await openDatabase(dbPath)
    dbs.push(second)
    const after = createRepository(second, createArtifactStore(artifactRoot))
    const restored = await after.getStructure('st-curated')
    expect(restored!.z).toBe(99)
    expect(restored!.conditions).toBe('curated-conditions-marker')
    expect(restored!.densityDiffraction).toBe(9.999)
    expect(restored!.densityMeasured).toBe(8.888)
    expect(restored!.lattice.a).toBe(4.916)
  })
})