import { afterEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, type Database } from '../db/database'
import { createArtifactStore } from '../db/artifacts'
import { createRepository } from '../db/repository'
import { createValidationRepository } from '../db/validation'
import { buildValidationRun } from '../lib/validationRun'
import { sha256Hex } from '../lib/provenance'
import { parseCif } from '../lib/cif'
import { buildBerylRecord, buildCalciteRecord, buildForsteriteRecord, buildGrossularRecord, buildGypsumRecord, buildHaliteRecord, buildPyriteRecord, buildQuartzRecord, buildRutileRecord, recordFromCif, BUNDLED_BERYL_CIF, BUNDLED_CALCITE_CIF, BUNDLED_FORSTERITE_CIF, BUNDLED_GROSSULAR_CIF, BUNDLED_GYPSUM_CIF, BUNDLED_HALITE_CIF, BUNDLED_PYRITE_CIF, BUNDLED_QUARTZ_CIF, BUNDLED_RUTILE_CIF } from './library'
import { BERYL_OVERLAY, CALCITE_OVERLAY, FORSTERITE_OVERLAY, GROSSULAR_OVERLAY, GYPSUM_OVERLAY, HALITE_OVERLAY, PYRITE_OVERLAY, QUARTZ_OVERLAY, RUTILE_OVERLAY } from './curatedOverlay'
import { projectToMineralRecord, type ProjectionDeps } from './recordAdapter'

const CIF_DIR = join(__dirname, '../lib/__fixtures__/cif')
const REAL_FIXTURES = [
  'quartz-9000775.cif',
  'rutile-9004141.cif',
  'beryl-1010541.cif',
  'gypsum-2300258.cif',
  'gypsum-I-5000039.cif',
  'calcite-9000965.cif',
  'anorthoclase-9000856.cif',
  'halite-9000629.cif',
  'beryl-9001018.cif',
  'rutile-fullcell.cif',
  'pyrite-FeS2-NEW5minmill-phase_0.derivative.cif',
  'forsterite-9000319.cif',
  'forsterite-1572966.cif',
  'grossular-9000439.cif',
]
const QUARTZ_SHA = '573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48'
const HALITE_SHA = '13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61'
const CALCITE_SHA = 'c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112'
const BERYL_SHA = 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c'
const RUTILE_SHA = 'ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce'
const GYPSUM_SHA = '7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b'
const PYRITE_SHA = '218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2'
const FORSTERITE_SHA = '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd'
const GROSSULAR_SHA = '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8'

// parseCif writes explicit `undefined` for absent optional provenance fields
// (cif.ts:537-540), while provenanceFromRow omits null columns. Both mean "no
// value recorded"; only rutile-fullcell.cif has all four absent. Normalizing
// both sides keeps toStrictEqual strict about every real field, array order and
// number, and ignores only that JS representation artifact.
function definedOnly(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(definedOnly)
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value)) {
      if (inner !== undefined) out[key] = definedOnly(inner)
    }
    return out
  }
  return value
}

const dirs: string[] = []
const dbs: Database[] = []

interface Harness extends ProjectionDeps {
  db: Database
}

async function harness(): Promise<Harness> {
  const dir = mkdtempSync(join(tmpdir(), 'mv-adapter-'))
  dirs.push(dir)
  const db = await openDatabase(join(dir, 'test.sqlite'))
  dbs.push(db)
  const repo = createRepository(db, createArtifactStore(join(dir, 'artifacts')))
  return { db, repo, validation: createValidationRepository(db) }
}

afterEach(() => {
  vi.useRealTimers()
  for (const db of dbs.splice(0)) db.close()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

async function seedQuartz(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-quartz', slug: 'quartz' })
  const parsed = parseCif(BUNDLED_QUARTZ_CIF, 'quartz.cif')
  if (!parsed.structure) throw new Error('bundled quartz failed to parse')
  const structure = parsed.structure
  structure.provenance = buildQuartzRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9000775',
    speciesId: 'sp-quartz',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9000775',
      inputSha256: await sha256Hex(BUNDLED_QUARTZ_CIF),
      report: structure.validation,
      ranAt: '2026-11-13T00:00:00.000Z',
    }),
  )
}

async function seedHalite(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-halite', slug: 'halite' })
  const parsed = parseCif(BUNDLED_HALITE_CIF, 'halite.cif')
  if (!parsed.structure) throw new Error('bundled halite failed to parse')
  const structure = parsed.structure
  structure.provenance = buildHaliteRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9000629',
    speciesId: 'sp-halite',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9000629',
      inputSha256: await sha256Hex(BUNDLED_HALITE_CIF),
      report: structure.validation,
      ranAt: '2026-11-14T00:00:00.000Z',
    }),
  )
}

async function seedCalcite(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-calcite', slug: 'calcite' })
  const parsed = parseCif(BUNDLED_CALCITE_CIF, 'calcite.cif')
  if (!parsed.structure) throw new Error('bundled calcite failed to parse')
  const structure = parsed.structure
  structure.provenance = buildCalciteRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9000965',
    speciesId: 'sp-calcite',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9000965',
      inputSha256: await sha256Hex(BUNDLED_CALCITE_CIF),
      report: structure.validation,
      ranAt: '2026-11-14T00:00:00.000Z',
    }),
  )
}

async function seedBeryl(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-beryl', slug: 'beryl' })
  const parsed = parseCif(BUNDLED_BERYL_CIF, 'beryl.cif')
  if (!parsed.structure) throw new Error('bundled beryl failed to parse')
  const structure = parsed.structure
  structure.provenance = buildBerylRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9001018',
    speciesId: 'sp-beryl',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9001018',
      inputSha256: await sha256Hex(BUNDLED_BERYL_CIF),
      report: structure.validation,
      ranAt: '2026-11-14T00:00:00.000Z',
    }),
  )
}

async function seedRutile(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-rutile', slug: 'rutile' })
  const parsed = parseCif(BUNDLED_RUTILE_CIF, 'rutile.cif')
  if (!parsed.structure) throw new Error('bundled rutile failed to parse')
  const structure = parsed.structure
  structure.provenance = buildRutileRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9004141',
    speciesId: 'sp-rutile',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9004141',
      inputSha256: await sha256Hex(BUNDLED_RUTILE_CIF),
      report: structure.validation,
      ranAt: '2026-11-15T00:00:00.000Z',
    }),
  )
}

async function seedGypsum(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-gypsum', slug: 'gypsum' })
  const parsed = parseCif(BUNDLED_GYPSUM_CIF, 'gypsum.cif')
  if (!parsed.structure) throw new Error('bundled gypsum failed to parse')
  const structure = parsed.structure
  structure.provenance = buildGypsumRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-2300258',
    speciesId: 'sp-gypsum',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-2300258',
      inputSha256: await sha256Hex(BUNDLED_GYPSUM_CIF),
      report: structure.validation,
      ranAt: '2026-11-15T00:00:00.000Z',
    }),
  )
}

async function seedPyrite(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-pyrite', slug: 'pyrite' })
  const parsed = parseCif(BUNDLED_PYRITE_CIF, 'pyrite.cif')
  if (!parsed.structure) throw new Error('bundled pyrite failed to parse')
  const structure = parsed.structure
  structure.provenance = buildPyriteRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-new5minmill-phase-0',
    speciesId: 'sp-pyrite',
    structure,
    sourceDatabase: 'Publisher supplement',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-new5minmill-phase-0',
      inputSha256: await sha256Hex(BUNDLED_PYRITE_CIF),
      report: structure.validation,
      ranAt: '2026-11-16T00:00:00.000Z',
    }),
  )
}

async function seedForsterite(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-forsterite', slug: 'forsterite' })
  const parsed = parseCif(BUNDLED_FORSTERITE_CIF, 'forsterite.cif')
  if (!parsed.structure) throw new Error('bundled forsterite failed to parse')
  const structure = parsed.structure
  structure.provenance = buildForsteriteRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9000319',
    speciesId: 'sp-forsterite',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9000319',
      inputSha256: await sha256Hex(BUNDLED_FORSTERITE_CIF),
      report: structure.validation,
      ranAt: '2026-11-16T00:00:00.000Z',
    }),
  )
}

async function seedGrossular(h: Harness): Promise<void> {
  h.repo.createSpecies({ speciesId: 'sp-grossular', slug: 'grossular' })
  const parsed = parseCif(BUNDLED_GROSSULAR_CIF, 'grossular.cif')
  if (!parsed.structure) throw new Error('bundled grossular failed to parse')
  const structure = parsed.structure
  structure.provenance = buildGrossularRecord().structure.provenance
  await h.repo.importStructure({
    structureId: 'st-cod-9000439',
    speciesId: 'sp-grossular',
    structure,
    sourceDatabase: 'COD',
  })
  h.validation.createRun(
    buildValidationRun({
      structureId: 'st-cod-9000439',
      inputSha256: await sha256Hex(BUNDLED_GROSSULAR_CIF),
      report: structure.validation,
      ranAt: '2026-11-18T00:00:00.000Z',
    }),
  )
}

describe('the quartz compatibility oracle', () => {
  it('deep-equals buildQuartzRecord()', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected).toStrictEqual(buildQuartzRecord())
  })

  it('keeps the legacy record id and the polymorph label verbatim', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected.id).toBe('quartz-alpha')
    expect(projected.name).toBe('α-Quartz')
    expect(projected.bundled).toBe(true)
  })

  it('emits a valid six-value provenance kind', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect([
      'experimental',
      'literature',
      'calculated',
      'illustrative',
      'encyclopedic',
      'unknown',
    ]).toContain(projected.structure.provenance.kind)
  })

  it('reconstructs rawCif byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_QUARTZ_CIF)
    expect(await sha256Hex(projected.structure.rawCif)).toBe(QUARTZ_SHA)
  })

  it('projects the stored validation run with identical strings and order', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected.structure.validation).toStrictEqual(buildQuartzRecord().structure.validation)
  })

  it('returns complete curated blocks, never partial ones', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    const oracle = buildQuartzRecord()
    expect(projected.properties).toStrictEqual(oracle.properties)
    expect(projected.raman).toStrictEqual(oracle.raman)
    expect(projected.geology).toStrictEqual(oracle.geology)
  })

  it('preserves the polymorph list verbatim without splitting it into relations', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected.geology?.polymorphs.length).toBe(6)
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps the eleven source ids in the original order', async () => {
    const h = await harness()
    await seedQuartz(h)
    const projected = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    expect(projected.sources).toStrictEqual(buildQuartzRecord().sources)
  })
})

describe('the halite compatibility oracle', () => {
  it('deep-equals buildHaliteRecord()', async () => {
    const h = await harness()
    await seedHalite(h)
    const projected = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(projected).toStrictEqual(buildHaliteRecord())
  })

  it('reconstructs rawCif byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedHalite(h)
    const projected = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_HALITE_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'halite-9000629.cif'), 'utf8'))
    expect(await sha256Hex(projected.structure.rawCif)).toBe(HALITE_SHA)
    expect(projected.structure.provenance.sha256).toBe(HALITE_SHA)
  })

  it('round-trips the 32 kbar cell, not the ambient handbook cell', async () => {
    const h = await harness()
    await seedHalite(h)
    const s = (await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 5.4533, b: 5.4533, c: 5.4533, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(162.173)
    expect(s.spaceGroupNumber).toBe(225)
    expect(s.z).toBe(4)
    expect(s.densityDiffraction).toBe(2.394)
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBeNull()
  })

  it('keeps the curated ambient density separate from the stored diffraction density', async () => {
    const h = await harness()
    await seedHalite(h)
    const projected = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(projected.properties?.density.value).toContain('2.168')
    expect(projected.properties?.density.value).toContain('2.165')
    expect(projected.properties?.density.value).not.toContain('2.394')
    expect(projected.structure.densityDiffraction).toBe(2.394)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedHalite(h)
    const p = (await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.value).toBe('Not reported in the Handbook of Mineralogy halite entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
  })

  it('round-trips empty polymorph, variety and use lists without inventing relations', async () => {
    const h = await harness()
    await seedHalite(h)
    const g = (await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)).geology!
    expect(g.polymorphs).toStrictEqual([])
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedHalite(h)
    const projected = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three halite source ids in order', async () => {
    const h = await harness()
    await seedHalite(h)
    const projected = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(projected.sources).toStrictEqual(['finger1978', 'hom-halite', 'warr2021'])
  })

  it('projects both bundled minerals from one database without cross-contamination', async () => {
    const h = await harness()
    await seedQuartz(h)
    await seedHalite(h)
    const q = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    const hal = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    expect(q).toStrictEqual(buildQuartzRecord())
    expect(hal).toStrictEqual(buildHaliteRecord())
    expect(hal.structure.rawCif).not.toBe(q.structure.rawCif)
    expect(hal.properties?.density.value).not.toBe(q.properties?.density.value)
  })
})

describe('the calcite compatibility oracle', () => {
  it('deep-equals buildCalciteRecord()', async () => {
    const h = await harness()
    await seedCalcite(h)
    const projected = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    expect(projected).toStrictEqual(buildCalciteRecord())
  })

  it('reconstructs rawCif byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedCalcite(h)
    const projected = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_CALCITE_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'calcite-9000965.cif'), 'utf8'))
    expect(await sha256Hex(projected.structure.rawCif)).toBe(CALCITE_SHA)
    expect(projected.structure.provenance.sha256).toBe(CALCITE_SHA)
  })

  it('round-trips the 24 °C cell, not the ambient handbook cell', async () => {
    const h = await harness()
    await seedCalcite(h)
    const s = (await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 4.988, b: 4.988, c: 17.061, alpha: 90, beta: 90, gamma: 120 })
    expect(s.volume).toBe(367.611)
    expect(s.spaceGroupNumber).toBe(167)
    expect(s.spaceGroupName).toBe('R -3 c :H')
    expect(s.crystalSystem).toBe('trigonal')
    expect(s.z).toBe(6)
    expect(s.densityDiffraction).toBe(2.713)
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBe('T = 297.15 K')
  })

  it('round-trips the anisotropic displacement parameters of all three sites', async () => {
    const h = await harness()
    await seedCalcite(h)
    const s = (await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)).structure
    expect(s.sites.map((site) => site.uij)).toStrictEqual([
      [0.01153, 0.01153, 0.01253, 0.00577, 0, 0],
      [0.01134, 0.01134, 0.0118, 0.00567, 0, 0],
      [0.01342, 0.0242, 0.02345, 0.0121, -0.00411, -0.00821],
    ])
    expect(s.atoms.length).toBe(30)
  })

  it('keeps the curated ambient densities separate from the stored diffraction density', async () => {
    const h = await harness()
    await seedCalcite(h)
    const projected = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    expect(projected.properties?.density.value).toContain('2.7102(2)')
    expect(projected.properties?.density.value).toContain('2.711')
    expect(projected.properties?.density.value).not.toContain('2.713')
    expect(projected.structure.densityDiffraction).toBe(2.713)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedCalcite(h)
    const p = (await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.value).toBe('Not reported in the Handbook of Mineralogy calcite entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
  })

  it('round-trips the two trimorphs without inventing relations, varieties or uses', async () => {
    const h = await harness()
    await seedCalcite(h)
    const g = (await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)).geology!
    expect(g.polymorphs.map((x) => x.name)).toStrictEqual(['Aragonite', 'Vaterite'])
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedCalcite(h)
    const projected = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three calcite source ids in order', async () => {
    const h = await harness()
    await seedCalcite(h)
    const projected = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    expect(projected.sources).toStrictEqual(['markgraf1985', 'hom-calcite', 'warr2021'])
  })

  it('projects all nine bundled minerals from one database without cross-contamination', async () => {
    const h = await harness()
    await seedQuartz(h)
    await seedHalite(h)
    await seedCalcite(h)
    await seedBeryl(h)
    await seedRutile(h)
    await seedGypsum(h)
    await seedPyrite(h)
    await seedForsterite(h)
    await seedGrossular(h)
    const q = await projectToMineralRecord(h, 'sp-quartz', 'st-cod-9000775', QUARTZ_OVERLAY)
    const hal = await projectToMineralRecord(h, 'sp-halite', 'st-cod-9000629', HALITE_OVERLAY)
    const cal = await projectToMineralRecord(h, 'sp-calcite', 'st-cod-9000965', CALCITE_OVERLAY)
    const ber = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    const rut = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    const gyp = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    const pyr = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    const fos = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    const gro = await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)
    expect(q).toStrictEqual(buildQuartzRecord())
    expect(hal).toStrictEqual(buildHaliteRecord())
    expect(cal).toStrictEqual(buildCalciteRecord())
    expect(ber).toStrictEqual(buildBerylRecord())
    expect(rut).toStrictEqual(buildRutileRecord())
    expect(gyp).toStrictEqual(buildGypsumRecord())
    expect(pyr).toStrictEqual(buildPyriteRecord())
    expect(fos).toStrictEqual(buildForsteriteRecord())
    expect(gro).toStrictEqual(buildGrossularRecord())
    const all = [q, hal, cal, ber, rut, gyp, pyr, fos, gro]
    expect(new Set(all.map((m) => m.structure.rawCif)).size).toBe(9)
    expect(new Set(all.map((m) => m.properties?.density.value)).size).toBe(9)
    expect(new Set(all.map((m) => m.structure.provenance.sourceId)).size).toBe(9)
  })
})

describe('the beryl compatibility oracle', () => {
  it('deep-equals buildBerylRecord()', async () => {
    const h = await harness()
    await seedBeryl(h)
    const projected = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    expect(projected).toStrictEqual(buildBerylRecord())
  })

  it('reconstructs rawCif byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedBeryl(h)
    const projected = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_BERYL_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'beryl-9001018.cif'), 'utf8'))
    expect(await sha256Hex(projected.structure.rawCif)).toBe(BERYL_SHA)
    expect(projected.structure.provenance.sha256).toBe(BERYL_SHA)
  })

  it('round-trips the ambient-pressure cell, not the handbook cell range', async () => {
    const h = await harness()
    await seedBeryl(h)
    const s = (await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 9.208, b: 9.208, c: 9.188, alpha: 90, beta: 90, gamma: 120 })
    expect(s.volume).toBe(674.656)
    expect(s.spaceGroupNumber).toBe(192)
    expect(s.spaceGroupName).toBe('P 6/m c c')
    expect(s.crystalSystem).toBe('hexagonal')
    expect(s.z).toBe(2)
    expect(s.symmetryOperations.length).toBe(24)
    expect(s.densityDiffraction).toBe(2.646)
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBe('P = 100 kPa')
  })

  it('round-trips all five sites with null uij and 58 expanded atoms', async () => {
    const h = await harness()
    await seedBeryl(h)
    const s = (await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)).structure
    expect(s.sites.map((site) => [site.label, site.fract, site.multiplicity])).toStrictEqual([
      ['Be', [0.5, 0, 0.25], 6],
      ['Al', [0.33333, 0.66667, 0.25], 4],
      ['Si', [0.3876, 0.1159, 0], 12],
      ['O1', [0.3103, 0.2369, 0], 12],
      ['O2', [0.4985, 0.1456, 0.1453], 24],
    ])
    // D2: the parser does not read _atom_site_U_iso_or_equiv, so projection must
    // not invent ADPs. The reported values survive in rawCif only.
    expect(s.sites.every((site) => site.uij === null)).toBe(true)
    expect(s.sites.every((site) => site.occupancy === 1)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.rawCif).toContain('_atom_site_U_iso_or_equiv')
    expect(s.atoms.length).toBe(58)
  })

  it('keeps the curated handbook densities separate from the stored diffraction density', async () => {
    const h = await harness()
    await seedBeryl(h)
    const projected = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    expect(projected.properties?.density.value).toContain('2.63–2.97')
    expect(projected.properties?.density.value).toContain('2.640')
    expect(projected.properties?.density.value).not.toContain('2.646')
    expect(projected.structure.densityDiffraction).toBe(2.646)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedBeryl(h)
    const p = (await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.value).toBe('Not reported in the Handbook of Mineralogy beryl entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
  })

  it('round-trips the optical indices without deriving birefringence', async () => {
    const h = await harness()
    await seedBeryl(h)
    const p = (await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)).properties!
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical character')).toBe('Uniaxial (−)')
    expect(byLabel.get('Refractive index nω')).toBe('1.567–1.610')
    expect(byLabel.get('Refractive index nε')).toBe('1.565–1.599')
    expect(JSON.stringify(p)).not.toContain('0.002')
  })

  it('leaves varieties, polymorphs and uses empty and invents no species relations', async () => {
    const h = await harness()
    await seedBeryl(h)
    const g = (await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)).geology!
    expect(g.varieties).toStrictEqual([])
    expect(g.polymorphs).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedBeryl(h)
    const projected = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three beryl source ids in order', async () => {
    const h = await harness()
    await seedBeryl(h)
    const projected = await projectToMineralRecord(h, 'sp-beryl', 'st-cod-9001018', BERYL_OVERLAY)
    expect(projected.sources).toStrictEqual(['hazen1986', 'hom-beryl', 'warr2021'])
  })
})

describe('the rutile compatibility oracle', () => {
  it('deep-equals buildRutileRecord()', async () => {
    const h = await harness()
    await seedRutile(h)
    const projected = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    expect(projected).toStrictEqual(buildRutileRecord())
  })

  it('reconstructs rawCif byte-for-byte from the artifact, not the synthetic fullcell', async () => {
    const h = await harness()
    await seedRutile(h)
    const projected = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_RUTILE_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'rutile-9004141.cif'), 'utf8'))
    expect(projected.structure.rawCif).not.toBe(readFileSync(join(CIF_DIR, 'rutile-fullcell.cif'), 'utf8'))
    expect(await sha256Hex(projected.structure.rawCif)).toBe(RUTILE_SHA)
    expect(projected.structure.provenance.sha256).toBe(RUTILE_SHA)
  })

  it('round-trips the 25 °C cell, not the handbook synthetic cell', async () => {
    const h = await harness()
    await seedRutile(h)
    const s = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 4.593, b: 4.593, c: 2.959, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(62.422)
    expect(s.spaceGroupNumber).toBe(136)
    expect(s.spaceGroupName).toBe('P 42/m n m')
    expect(s.crystalSystem).toBe('tetragonal')
    expect(s.z).toBe(2)
    expect(s.symmetryOperations.length).toBe(16)
    expect(s.densityDiffraction).toBe(4.25)
    expect(s.densityMeasured).toBeNull()
    expect(s.lattice.a).not.toBe(4.5937)
    expect(s.lattice.c).not.toBe(2.9587)
  })

  it('round-trips both sites with anisotropic ADPs and 6 expanded atoms', async () => {
    const h = await harness()
    await seedRutile(h)
    const s = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).structure
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.multiplicity])).toStrictEqual([
      ['Ti', 'Ti', [0, 0, 0], 2],
      ['O', 'O', [0.3051, 0.3051, 0], 4],
    ])
    expect(s.sites.map((site) => site.uij)).toStrictEqual([
      [0.00695, 0.00695, 0.00204, -0.00011, 0, 0],
      [0.00823, 0.00823, 0.00435, -0.0015, 0, 0],
    ])
    // The CIF has no occupancy column; the parser default must survive projection
    // as a default, not become a reported measurement.
    expect(s.sites.every((site) => site.occupancy === 1)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.rawCif).not.toContain('_atom_site_occupancy')
    expect(s.atoms.length).toBe(6)
    expect(s.atoms.filter((a) => a.element === 'Ti').length).toBe(2)
    expect(s.atoms.filter((a) => a.element === 'O').length).toBe(4)
  })

  it('leaves conditions null rather than inventing a temperature or pressure', async () => {
    const h = await harness()
    await seedRutile(h)
    const s = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).structure
    expect(s.conditions).toBeNull()
    expect(s.rawCif).not.toContain('_diffrn_ambient_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_pressure')
    expect(s.provenance.detail).toMatch(/25 degrees C/)
    expect(s.provenance.detail).toMatch(/pressure is undocumented/)
    expect(s.provenance.detail).toMatch(/occupancy 1/)
  })

  it('keeps the four densities conceptually separate through projection', async () => {
    const h = await harness()
    await seedRutile(h)
    const projected = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    expect(projected.properties?.density.value).toContain('4.23(2)')
    expect(projected.properties?.density.value).toContain('measured')
    expect(projected.properties?.density.value).toContain('calculated')
    expect(projected.properties?.density.value).not.toContain('4.250')
    expect(projected.properties?.density.value).not.toContain('4.24911')
    expect(projected.properties?.density.note).toContain('4.250')
    expect(projected.properties?.density.note).toContain('4.24911')
    expect(projected.structure.densityDiffraction).toBe(4.25)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedRutile(h)
    const p = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind).toBe('unknown')
      expect(missing.value).toBe('Not reported in the Handbook of Mineralogy rutile entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
  })

  it('round-trips the optical indices without deriving birefringence', async () => {
    const h = await harness()
    await seedRutile(h)
    const p = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).properties!
    const byLabel = new Map(p.optical.map((o) => [o.label, o.value]))
    expect(byLabel.get('Optical character')).toBe('Uniaxial (+)')
    expect(byLabel.get('Refractive index nω')).toBe('2.605–2.613')
    expect(byLabel.get('Refractive index nε')).toBe('2.899–2.901')
    expect(p.optical.some((o) => /birefringence/i.test(o.label))).toBe(false)
    expect(JSON.stringify(p)).not.toContain('0.294')
    expect(JSON.stringify(p)).not.toContain('0.288')
  })

  it('round-trips the two trimorphs without inventing relations, varieties or uses', async () => {
    const h = await harness()
    await seedRutile(h)
    const g = (await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)).geology!
    expect(g.polymorphs.map((x) => x.name)).toStrictEqual(['Anatase', 'Brookite'])
    expect(g.polymorphs.every((x) => x.formula === 'TiO2')).toBe(true)
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedRutile(h)
    const projected = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three rutile source ids in order', async () => {
    const h = await harness()
    await seedRutile(h)
    const projected = await projectToMineralRecord(h, 'sp-rutile', 'st-cod-9004141', RUTILE_OVERLAY)
    expect(projected.sources).toStrictEqual(['meagher1979', 'hom-rutile', 'warr2021'])
  })
})

describe('the gypsum compatibility oracle', () => {
  it('deep-equals buildGypsumRecord()', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected).toStrictEqual(buildGypsumRecord())
  })

  it('reconstructs rawCif byte-for-byte from the artifact, not the I2/c fixture', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_GYPSUM_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'gypsum-2300258.cif'), 'utf8'))
    expect(projected.structure.rawCif).not.toBe(readFileSync(join(CIF_DIR, 'gypsum-I-5000039.cif'), 'utf8'))
    expect(await sha256Hex(projected.structure.rawCif)).toBe(GYPSUM_SHA)
    expect(projected.structure.provenance.sha256).toBe(GYPSUM_SHA)
  })

  it('round-trips the C2/c neutron cell, not the I2/c determination', async () => {
    const h = await harness()
    await seedGypsum(h)
    const s = (await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 6.28689, b: 15.2131, c: 6.52996, alpha: 90, beta: 127.4304, gamma: 90 })
    expect(s.volume).toBe(495.95)
    expect(s.spaceGroupNumber).toBe(15)
    expect(s.spaceGroupName).toBe('C 1 2/c 1')
    expect(s.crystalSystem).toBe('monoclinic')
    expect(s.z).toBe(4)
    expect(s.symmetryOperations.length).toBe(8)
    expect(s.volume).not.toBe(494.4)
    expect(s.lattice.a).not.toBe(5.67)
    expect(s.lattice.beta).not.toBe(118.6)
    expect(s.spaceGroupName).not.toBe('I 1 2/c 1')
  })

  it('round-trips all seven sites with anisotropic ADPs and all 16 hydrogens', async () => {
    const h = await harness()
    await seedGypsum(h)
    const s = (await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)).structure
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.multiplicity])).toStrictEqual([
      ['CA1', 'Ca', [0.5, 0.07854, 0.75], 4],
      ['S2', 'S', [0, 0.0774, 0.75], 4],
      ['O3', 'O', [0.0353, 0.13257, 0.5871], 8],
      ['O4', 'O', [0.2426, 0.02279, 0.9101], 8],
      ['O5', 'O', [0.6191, 0.18253, 0.0763], 8],
      ['H6', 'H', [0.7512, 0.1602, 0.2578], 8],
      ['H7', 'H', [0.5936, 0.24203, 0.0872], 8],
    ])
    expect(s.sites.map((site) => site.uij)).toStrictEqual([
      [0.0136, 0.0132, 0.0086, 0, 0.0108, 0],
      [0.0031, 0.0092, 0.0127, 0, 0.0037, 0],
      [0.0097, 0.0214, 0.0133, 0.0002, 0.0079, 0.0075],
      [0.0056, 0.0221, 0.0161, 0.0038, 0.006, 0.0064],
      [0.0222, 0.025, 0.0128, 0.0066, 0.0071, 0.0018],
      [0.0324, 0.0396, 0.0104, 0.0008, 0.0017, 0.0024],
      [0.0396, 0.0381, 0.0381, 0, 0.0186, -0.0099],
    ])
    expect(s.sites.every((site) => site.occupancy === 1)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.rawCif).toContain('_atom_site_occupancy')
    expect(s.rawCif).not.toContain('_atom_site_wyckoff_symbol')
    expect(s.atoms.length).toBe(48)
    expect(s.atoms.filter((a) => a.element === 'H').length).toBe(16)
    expect(s.atoms.filter((a) => a.element === 'Ca').length).toBe(4)
    expect(s.atoms.filter((a) => a.element === 'S').length).toBe(4)
    expect(s.atoms.filter((a) => a.element === 'O').length).toBe(24)
  })

  it('leaves conditions null and keeps the unread 300 K tag disclosed', async () => {
    const h = await harness()
    await seedGypsum(h)
    const s = (await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)).structure
    expect(s.conditions).toBeNull()
    expect(s.rawCif).toContain('_cell_measurement_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_pressure')
    expect(s.provenance.detail).toMatch(/_cell_measurement_temperature/)
    expect(s.provenance.detail).toMatch(/300 K/)
    expect(s.provenance.detail).toMatch(/No pressure is reported/)
  })

  it('keeps the experimental override and its unknown-classifier disclosure', async () => {
    const h = await harness()
    await seedGypsum(h)
    const p = (await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)).structure.provenance
    expect(parseCif(BUNDLED_GYPSUM_CIF, 'gypsum.cif').structure!.provenance.kind).toBe('unknown')
    expect(p.kind).toBe('experimental')
    expect(p.detail).toMatch(/classifier returns unknown/)
    expect(p.detail).toMatch(/neutron powder diffraction/)
    expect(p.source).toBe('COD 2300258 · IUCr Journals')
    expect(p.referenceId).toBe('henry2009')
    expect(p.sourceId).toBe('2300258')
    expect(p.retrieved).toBe('2016-02-21')
    expect(p.license).toMatch(/proper attribution/)
  })

  it('reports no density from the file and keeps the derived value labelled calculated', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.structure.densityDiffraction).toBeNull()
    expect(projected.structure.densityMeasured).toBeNull()
    expect(projected.properties?.density.provenance.kind).toBe('calculated')
    expect(projected.properties?.density.value).toContain('2.30576')
    expect(projected.properties?.density.value).toContain('not a reported measurement')
    expect(projected.properties?.density.note).toContain('495.95')
    expect(JSON.stringify(projected.properties)).not.toContain('2.31')
  })

  it('keeps the conventional formula rather than the canonicalized sum', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.formula).toBe('CaSO4·2H2O')
    expect(projected.formula).not.toBe('CaH4SO6')
    expect(projected.structure.provenance.detail).toMatch(/CaH4SO6/)
    expect(projected.structure.provenance.detail).toMatch(/_chemical_formula_moiety/)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedGypsum(h)
    const p = (await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)).properties!
    for (const missing of [
      p.hardness, p.luster, p.streak, p.fracture, p.cleavage, p.tenacity,
      p.diaphaneity, p.piezoelectric, p.meltingPoint, p.phaseTransition,
    ]) {
      expect(missing.provenance.kind, missing.label).toBe('unknown')
      expect(missing.value, missing.label).toBe('Not reported in the COD 2300258 source file.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.optical).toStrictEqual([])
    expect(p.oxidationStates).toStrictEqual([])
  })

  it('keeps geology null rather than substituting an empty encyclopedic block', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.geology).toBeNull()
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the single gypsum source id and no borrowed nomenclature authority', async () => {
    const h = await harness()
    await seedGypsum(h)
    const projected = await projectToMineralRecord(h, 'sp-gypsum', 'st-cod-2300258', GYPSUM_OVERLAY)
    expect(projected.sources).toStrictEqual(['henry2009'])
    expect(projected.sources).not.toContain('warr2021')
  })
})

describe('the pyrite compatibility oracle', () => {
  it('deep-equals buildPyriteRecord()', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected).toStrictEqual(buildPyriteRecord())
  })

  it('reconstructs the CRLF derivative byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_PYRITE_CIF)
    expect(projected.structure.rawCif).toBe(
      readFileSync(join(CIF_DIR, 'pyrite-FeS2-NEW5minmill-phase_0.derivative.cif'), 'utf8'),
    )
    expect(projected.structure.rawCif).toContain('\r\n')
    expect(projected.structure.rawCif.length).toBe(4618)
    expect(await sha256Hex(projected.structure.rawCif)).toBe(PYRITE_SHA)
    expect(projected.structure.provenance.sha256).toBe(PYRITE_SHA)
  })

  it('round-trips the refined cubic cell, never the handbook cell', async () => {
    const h = await harness()
    await seedPyrite(h)
    const s = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 5.41973, b: 5.41973, c: 5.41973, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(159.1963)
    expect(s.spaceGroupNumber).toBe(205)
    expect(s.spaceGroupName).toBe('P a -3')
    expect(s.crystalSystem).toBe('cubic')
    expect(s.z).toBe(4)
    expect(s.symmetryOperations.length).toBe(24)
    expect(new Set(s.symmetryOperations).size).toBe(24)
    expect(s.lattice.a).not.toBe(5.4179)
  })

  it('round-trips both sites with fixed occupancies and null uij and wyckoff', async () => {
    const h = await harness()
    await seedPyrite(h)
    const s = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).structure
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.occupancy, site.multiplicity])).toStrictEqual([
      ['Fe1', 'Fe', [0, 0, 0], 1, 4],
      ['S2', 'S', [0.38533, 0.38533, 0.38533], 1, 8],
    ])
    expect(s.sites.every((site) => site.uij === null)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.rawCif).toContain('_atom_site_U_iso_or_equiv')
    expect(s.rawCif).not.toContain('_atom_site_aniso_U_')
    expect(s.rawCif).not.toContain('_atom_site_Wyckoff_symbol')
    expect(s.atoms.length).toBe(12)
    expect(s.atoms.filter((a) => a.element === 'Fe').length).toBe(4)
    expect(s.atoms.filter((a) => a.element === 'S').length).toBe(8)
    expect(s.provenance.detail).toContain('0.0079(3)')
    expect(s.provenance.detail).toContain('0.0097(3)')
    expect(s.provenance.detail).toMatch(/4a/)
    expect(s.provenance.detail).toMatch(/8c/)
  })

  it('leaves conditions null and keeps the curated 300 K and 100 kPa disclosed', async () => {
    const h = await harness()
    await seedPyrite(h)
    const s = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).structure
    expect(s.conditions).toBeNull()
    expect(s.rawCif).toContain('_cell_measurement_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_pressure')
    expect(s.provenance.detail).toContain('300 K')
    expect(s.provenance.detail).toContain('100 kPa')
  })

  it('keeps the experimental override and the extracted-datablock identity', async () => {
    const h = await harness()
    await seedPyrite(h)
    const p = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).structure.provenance
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('mcdougall2022')
    expect(p.source).toMatch(/McDougall/)
    expect(p.sourceId).toBe('NEW5minmill_phase_0')
    expect(p.fileName).toBe('pyrite.cif')
    expect(p.sourceUrl).toBe('https://pmc.ncbi.nlm.nih.gov/articles/instance/9721321/bin/j-55-01572-sup8.cif')
    expect(p.retrieved).toBe('2026-11-15')
    expect(p.imported).toBe('2026-11-16')
    expect(p.license).toMatch(/CC-BY/)
    expect(p.detail).toContain('j-55-01572-sup8.cif')
    expect(p.detail).toContain('9650df5dfc6bf7ff094de2deadbef4e874076bf2d6bb7608bae3156cf6d23f28')
    expect(p.detail).toContain('353526')
    expect(p.detail).toContain('[6072, 10690)')
    expect(p.detail).toMatch(/extracted datablock/i)
    expect(p.detail).toMatch(/eight datablocks/i)
    expect(p.detail).toMatch(/no header licence/i)
  })

  it('keeps the refinement residuals and labels RF as a per-phase residual', async () => {
    const h = await harness()
    await seedPyrite(h)
    const d = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).structure.provenance.detail!
    expect(d).toContain('GSAS-II')
    expect(d).toContain('1.78892')
    expect(d).toContain('1.79278')
    expect(d).toContain('1.7891')
    expect(d).toContain('1184')
    expect(d).toContain('0.09317')
    expect(d).toContain('0.07083')
    expect(d).toContain('0.04032')
    expect(d).toContain('2.319')
    expect(d).toContain('0.02912')
    expect(d).toMatch(/not the overall/i)
    expect(d).toContain('04-014-3191')
    expect(d).toMatch(/starting model/i)
  })

  it('keeps the four densities of different meaning apart', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected.structure.densityDiffraction).toBe(5.0054)
    expect(projected.structure.densityMeasured).toBeNull()
    expect(projected.properties?.density.value).toContain('5.018')
    expect(projected.properties?.density.value).toContain('5.013')
    expect(projected.properties?.density.provenance.kind).toBe('literature')
    expect(projected.properties?.density.note).toContain('5.00531')
    expect(projected.properties?.density.note).toContain('5.419730(29)')
    expect(projected.properties?.density.note).toContain('5.4179')
    expect(projected.properties?.density.note).toContain('5.41696')
  })

  it('keeps the ideal FeS2 end-member formula and the concentrate disclosure', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected.formula).toBe('FeS2')
    const d = projected.structure.provenance.detail!
    expect(d).toMatch(/end-member/i)
    expect(d).toContain('80.29(27)')
    expect(d).toMatch(/Thackaringa/)
    expect(d).toMatch(/not refined/i)
    expect(d).toContain('0.987(8)')
    expect(d).toMatch(/possible, not established/i)
    expect(d).not.toMatch(/pure natural pyrite/i)
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedPyrite(h)
    const p = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind, missing.label).toBe('unknown')
      expect(missing.value, missing.label).toBe('Not reported in the Handbook of Mineralogy pyrite entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
    expect(p.optical.map((o) => o.label)).toStrictEqual(['Color', 'Anisotropism', 'Reflectance R'])
    expect(JSON.stringify(p)).not.toContain('Refractive index')
    expect(JSON.stringify(p)).not.toContain('Birefringence')
  })

  it('round-trips marcasite as the sole polymorph with no varieties or uses', async () => {
    const h = await harness()
    await seedPyrite(h)
    const g = (await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)).geology!
    expect(g.polymorphs.map((x) => x.name)).toStrictEqual(['Marcasite'])
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.localities.length).toBe(14)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(g.formation).toMatch(/cattierite/i)
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three pyrite source ids in order', async () => {
    const h = await harness()
    await seedPyrite(h)
    const projected = await projectToMineralRecord(h, 'sp-pyrite', 'st-new5minmill-phase-0', PYRITE_OVERLAY)
    expect(projected.sources).toStrictEqual(['mcdougall2022', 'hom-pyrite', 'warr2021'])
  })
})

describe('the forsterite compatibility oracle', () => {
  it('deep-equals buildForsteriteRecord()', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected).toStrictEqual(buildForsteriteRecord())
  })

  it('reconstructs the LF datablock byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_FORSTERITE_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'forsterite-9000319.cif'), 'utf8'))
    expect(projected.structure.rawCif).not.toContain('\r')
    expect(projected.structure.rawCif.length).toBe(2490)
    expect(await sha256Hex(projected.structure.rawCif)).toBe(FORSTERITE_SHA)
    expect(projected.structure.provenance.sha256).toBe(FORSTERITE_SHA)
  })

  it('round-trips the refined orthorhombic cell, never the handbook cell', async () => {
    const h = await harness()
    await seedForsterite(h)
    const s = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 4.756, b: 10.207, c: 5.98, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(290.296)
    expect(s.spaceGroupNumber).toBe(62)
    expect(s.spaceGroupName).toBe('P b n m')
    expect(s.crystalSystem).toBe('orthorhombic')
    expect(s.z).toBe(4)
    expect(s.symmetryOperations.length).toBe(8)
    expect(new Set(s.symmetryOperations).size).toBe(8)
    expect(s.lattice.a).not.toBe(4.754)
  })

  it('round-trips six sites with assumed occupancies and null uij and wyckoff', async () => {
    const h = await harness()
    await seedForsterite(h)
    const s = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).structure
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.occupancy, site.multiplicity])).toStrictEqual([
      ['Mg1', 'Mg', [0, 0, 0], 1, 4],
      ['Mg2', 'Mg', [0.9915, 0.2774, 0.25], 1, 4],
      ['Si', 'Si', [0.4262, 0.094, 0.25], 1, 4],
      ['O1', 'O', [0.7657, 0.0913, 0.25], 1, 4],
      ['O2', 'O', [0.2215, 0.4474, 0.25], 1, 4],
      ['O3', 'O', [0.2777, 0.1628, 0.0331], 1, 8],
    ])
    expect(s.sites.every((site) => site.uij === null)).toBe(true)
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.rawCif).toContain('_atom_site_U_iso_or_equiv')
    expect(s.rawCif).not.toContain('_atom_site_aniso_U_')
    expect(s.rawCif).not.toContain('_atom_site_Wyckoff_symbol')
    expect(s.atoms.length).toBe(28)
    expect(s.atoms.filter((a) => a.element === 'Mg').length).toBe(8)
    expect(s.atoms.filter((a) => a.element === 'Si').length).toBe(4)
    expect(s.atoms.filter((a) => a.element === 'O').length).toBe(16)
    expect(s.provenance.detail).toContain('0.00329')
    expect(s.provenance.detail).toContain('0.00279')
    expect(s.provenance.detail).toContain('0.00101')
    expect(s.provenance.detail).toMatch(/4a/)
    expect(s.provenance.detail).toMatch(/4c/)
    expect(s.provenance.detail).toMatch(/8d/)
  })

  it('parses T = 298.15 K into conditions and infers no pressure', async () => {
    const h = await harness()
    await seedForsterite(h)
    const s = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).structure
    expect(s.conditions).toBe('T = 298.15 K')
    expect(s.rawCif).toContain('_diffrn_ambient_temperature')
    expect(s.rawCif).not.toContain('_diffrn_ambient_pressure')
    expect(s.provenance.detail).toContain('T = 298.15 K')
    expect(s.provenance.detail).toMatch(/no pressure is inferred/)
  })

  it('keeps the experimental classification and the COD/AMCSD source identity', async () => {
    const h = await harness()
    await seedForsterite(h)
    const p = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).structure.provenance
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('smyth1973')
    expect(p.source).toBe('COD 9000319 · AMCSD 0000328')
    expect(p.sourceId).toBe('9000319')
    expect(p.fileName).toBe('forsterite.cif')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/9000319.html')
    expect(p.retrieved).toBe('2025-11-01')
    expect(p.imported).toBe('2026-11-16')
    expect(p.license).toMatch(/attribution/)
    expect(p.detail).toContain('revision 303136')
    expect(p.detail).toContain('AMCSD 0000328')
    expect(p.detail).toMatch(/COD 9000535 is not used/)
  })

  it('curates R = 0.048 and the cell esds from the publication, not from CIF tags', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    const d = projected.structure.provenance.detail!
    expect(d).toContain('R = 0.048')
    expect(d).toContain('956 observations')
    expect(d).toMatch(/one part per thousand/)
    expect(d).toMatch(/no _refine_ls_R_factor tag/)
    expect(projected.structure.rawCif).not.toContain('_refine_ls_R_factor')
  })

  it('discloses the synthetic melt-grown specimen, its supplier and the MnO trace', async () => {
    const h = await harness()
    await seedForsterite(h)
    const d = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).structure.provenance.detail!
    expect(d).toMatch(/Union Carbide/)
    expect(d).toMatch(/A\. Duba/)
    expect(d).toMatch(/grown from a melt/)
    expect(d).toContain('0.16 wt% MnO')
    expect(d).toContain('"Synthetic"')
  })

  it('keeps the four densities of different meaning apart', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected.structure.densityDiffraction).toBe(3.219)
    expect(projected.structure.densityMeasured).toBeNull()
    expect(projected.properties?.density.value).toContain('3.275')
    expect(projected.properties?.density.value).toContain('3.271')
    expect(projected.properties?.density.provenance.kind).toBe('literature')
    expect(projected.properties?.density.note).toContain('3.219')
    expect(projected.properties?.density.note).toContain('3.2191')
    expect(projected.properties?.density.note).toContain('4.7540')
    expect(projected.properties?.density.note).toContain('4.756')
  })

  it('keeps the ideal Mg2SiO4 end-member formula', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected.formula).toBe('Mg2SiO4')
    const d = projected.structure.provenance.detail!
    expect(d).toMatch(/end-member/)
    expect(d).toContain('M = 140.691')
  })

  it('does not turn an unknown property into a value during projection', async () => {
    const h = await harness()
    await seedForsterite(h)
    const p = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).properties!
    for (const missing of [p.piezoelectric, p.meltingPoint, p.phaseTransition]) {
      expect(missing.provenance.kind, missing.label).toBe('unknown')
      expect(missing.value, missing.label).toBe('Not reported in the Handbook of Mineralogy forsterite entry.')
    }
    expect(p.bonding.provenance.kind).toBe('unknown')
    expect(p.oxidationStates).toStrictEqual([])
    expect(p.optical.length).toBe(8)
    const labels = p.optical.map((o) => o.label.toLowerCase())
    expect(labels.some((l) => l.includes('birefringence'))).toBe(false)
    expect(labels.some((l) => l.includes('pleochroism'))).toBe(false)
  })

  it('round-trips ringwoodite and wadsleyite as the only polymorphs with no varieties or uses', async () => {
    const h = await harness()
    await seedForsterite(h)
    const g = (await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)).geology!
    expect(g.polymorphs.map((x) => x.name)).toStrictEqual(['Ringwoodite', 'Wadsleyite'])
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.localities.length).toBe(12)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(g.formation).toMatch(/olivine group/i)
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })

  it('keeps raman null rather than substituting an empty dataset', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected.raman).toBeNull()
  })

  it('keeps the three forsterite source ids in order', async () => {
    const h = await harness()
    await seedForsterite(h)
    const projected = await projectToMineralRecord(h, 'sp-forsterite', 'st-cod-9000319', FORSTERITE_OVERLAY)
    expect(projected.sources).toStrictEqual(['smyth1973', 'hom-forsterite', 'warr2021'])
  })
})

describe('the grossular compatibility oracle', () => {
  it('deep-equals buildGrossularRecord()', async () => {
    const h = await harness()
    await seedGrossular(h)
    const projected = await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)
    expect(projected).toStrictEqual(buildGrossularRecord())
  })

  it('reconstructs the LF datablock byte-for-byte from the artifact', async () => {
    const h = await harness()
    await seedGrossular(h)
    const projected = await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)
    expect(projected.structure.rawCif).toBe(BUNDLED_GROSSULAR_CIF)
    expect(projected.structure.rawCif).toBe(readFileSync(join(CIF_DIR, 'grossular-9000439.cif'), 'utf8'))
    expect(projected.structure.rawCif).not.toContain('\r')
    expect(projected.structure.rawCif.length).toBe(4037)
    expect(await sha256Hex(projected.structure.rawCif)).toBe(GROSSULAR_SHA)
    expect(projected.structure.provenance.sha256).toBe(GROSSULAR_SHA)
  })

  it('round-trips the cubic cell and the four asymmetric sites', async () => {
    const h = await harness()
    await seedGrossular(h)
    const s = (await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)).structure
    expect(s.lattice).toStrictEqual({ a: 11.846, b: 11.846, c: 11.846, alpha: 90, beta: 90, gamma: 90 })
    expect(s.volume).toBe(1662.322)
    expect(s.spaceGroupNumber).toBe(230)
    expect(s.spaceGroupName).toBe('I a -3 d')
    expect(s.crystalSystem).toBe('cubic')
    expect(s.z).toBe(8)
    expect(s.symmetryOperations.length).toBe(96)
    expect(new Set(s.symmetryOperations).size).toBe(96)
    expect(s.sites.map((site) => [site.label, site.element, site.fract, site.occupancy, site.multiplicity])).toStrictEqual([
      ['Ca', 'Ca', [0.125, 0, 0.25], 1, 24],
      ['Al', 'Al', [0, 0, 0], 1, 16],
      ['Si', 'Si', [0, 0.25, 0.375], 1, 24],
      ['O', 'O', [0.038, 0.0447, 0.6512], 1, 96],
    ])
    expect(s.sites.every((site) => site.wyckoff === null)).toBe(true)
    expect(s.atoms.length).toBe(160)
    expect(s.atoms.filter((a) => a.element === 'Ca').length).toBe(24)
    expect(s.atoms.filter((a) => a.element === 'Al').length).toBe(16)
    expect(s.atoms.filter((a) => a.element === 'Si').length).toBe(24)
    expect(s.atoms.filter((a) => a.element === 'O').length).toBe(96)
  })

  it('keeps the Al uij null while Ca, Si and O carry tensors', async () => {
    const h = await harness()
    await seedGrossular(h)
    const s = (await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)).structure
    expect(s.sites.map((site) => site.uij === null)).toStrictEqual([false, true, false, false])
    expect(s.sites[0].uij).toStrictEqual([0.00519, 0.00483, 0.00483, 0, 0, 0.00043])
    expect(s.sites[2].uij).toStrictEqual([0.001, 0.001, 0.0096, 0, 0, 0])
    expect(s.sites[3].uij).toStrictEqual([0.00547, 0.00227, 0.00633, -0.0032, -0.00249, 0.00064])
    expect(s.rawCif).toContain('_atom_site_U_iso_or_equiv')
    expect(s.rawCif).toContain('Al 0.00000 0.00000 0.00000 0.00507')
    expect(s.rawCif).not.toContain('_atom_site_Wyckoff_symbol')
  })

  it('keeps the five densities of different meaning apart', async () => {
    const h = await harness()
    await seedGrossular(h)
    const projected = await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)
    expect(projected.structure.densityDiffraction).toBe(3.6)
    expect(projected.structure.densityMeasured).toBeNull()
    expect(projected.formula).toBe('Ca3Al2Si3O12')
    expect(projected.properties?.density.value).toContain('3.594')
    expect(projected.properties?.density.note).toContain('3.62')
    expect(projected.properties?.density.note).toContain('3.5997')
    expect(projected.properties?.density.note).toContain('11.851')
    expect(projected.properties?.density.note).toContain('11.846')
    expect(projected.structure.provenance.detail).toContain('M = 450.441')
  })

  it('parses T = 298.15 K into conditions and infers no pressure', async () => {
    const h = await harness()
    await seedGrossular(h)
    const s = (await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)).structure
    expect(s.conditions).toBe('T = 298.15 K')
    expect(s.rawCif).not.toContain('_diffrn_ambient_pressure')
    expect(s.provenance.detail).toMatch(/no pressure is inferred/)
  })

  it('keeps the experimental classification and the COD/AMCSD source identity', async () => {
    const h = await harness()
    await seedGrossular(h)
    const p = (await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)).structure.provenance
    expect(p.kind).toBe('experimental')
    expect(p.referenceId).toBe('meagher1975')
    expect(p.source).toBe('COD 9000439 · AMCSD 0000450')
    expect(p.sourceId).toBe('9000439')
    expect(p.fileName).toBe('grossular.cif')
    expect(p.sourceUrl).toBe('https://www.crystallography.net/cod/9000439.html')
    expect(p.retrieved).toBe('2024-04-18')
    expect(p.imported).toBe('2026-11-18')
    expect(p.detail).toContain('revision 291269')
    expect(p.detail).toContain('AMCSD 0000450')
    expect(p.detail).toMatch(/COD 9000236/)
    expect(p.detail).toMatch(/COD 9000622/)
  })

  it('keeps raman null and the three grossular source ids in order', async () => {
    const h = await harness()
    await seedGrossular(h)
    const projected = await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)
    expect(projected.raman).toBeNull()
    expect(projected.sources).toStrictEqual(['meagher1975', 'hom-grossular', 'warr2021'])
  })

  it('round-trips no polymorphs, no varieties and no uses, with 17 localities', async () => {
    const h = await harness()
    await seedGrossular(h)
    const g = (await projectToMineralRecord(h, 'sp-grossular', 'st-cod-9000439', GROSSULAR_OVERLAY)).geology!
    expect(g.polymorphs).toStrictEqual([])
    expect(g.varieties).toStrictEqual([])
    expect(g.uses).toStrictEqual([])
    expect(g.localities.length).toBe(17)
    expect(g.stabilityNote.provenance.kind).toBe('unknown')
    expect(g.formation).toMatch(/garnet group/i)
    expect(h.db.raw.prepare('SELECT COUNT(*) AS n FROM species_relation').get()).toEqual({ n: 0 })
  })
})

describe('the fourteen-fixture import gate', () => {
  for (const name of REAL_FIXTURES) {
    it(`reproduces recordFromCif for ${name} apart from the non-deterministic id`, async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-11-13T12:00:00.000Z'))
      const h = await harness()
      const text = readFileSync(join(CIF_DIR, name), 'utf8')
      const imported = await recordFromCif(text, name)
      if (!imported.record) throw new Error(`${name} failed to import: ${imported.errors.join('; ')}`)
      const structureId = `st-${name}`
      await h.repo.importStructure({ structureId, structure: imported.record.structure })
      h.validation.createRun(
        buildValidationRun({
          structureId,
          inputSha256: await sha256Hex(text),
          report: imported.record.structure.validation,
          ranAt: '2026-11-13T12:00:00.000Z',
        }),
      )
      const projected = await projectToMineralRecord(h, null, structureId, null)
      const { id: projectedId, ...projectedRest } = projected
      const { id: importedId, ...importedRest } = imported.record
      expect(projectedId).not.toBe(importedId)
      expect(definedOnly(projectedRest)).toStrictEqual(definedOnly(importedRest))
    })
  }

  it('leaves species_id NULL for every imported structure', async () => {
    const h = await harness()
    for (const name of REAL_FIXTURES) {
      const text = readFileSync(join(CIF_DIR, name), 'utf8')
      const imported = await recordFromCif(text, name)
      if (!imported.record) throw new Error(`${name} failed to import`)
      await h.repo.importStructure({ structureId: `st-${name}`, structure: imported.record.structure })
    }
    expect(h.repo.listSpecies()).toEqual([])
    expect(h.repo.listStructures().every((s) => s.speciesId === null)).toBe(true)
  })
})

describe('missing validation is never presented as success', () => {
  it('throws when the structure has no stored validation run', async () => {
    const h = await harness()
    const text = readFileSync(join(CIF_DIR, REAL_FIXTURES[0]), 'utf8')
    const imported = await recordFromCif(text, 'quartz.cif')
    if (!imported.record) throw new Error('failed to import')
    await h.repo.importStructure({ structureId: 'st-1', structure: imported.record.structure })
    await expect(projectToMineralRecord(h, null, 'st-1', null)).rejects.toThrow(/no validation run/)
  })

  it('throws for an unknown structure rather than returning an empty record', async () => {
    const h = await harness()
    await expect(projectToMineralRecord(h, null, 'st-nope', null)).rejects.toThrow(/Unknown structure/)
  })
})