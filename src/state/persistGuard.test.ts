import { beforeEach, describe, expect, it } from 'vitest'
import { buildQuartzRecord } from '../data/library'
import type { MineralRecord } from '../types/mineral'
import {
  PERSIST_KEY,
  PERSIST_VERSION,
  beginRehydration,
  classifyRecord,
  createGuardedStorage,
  guardPersistedState,
  migratePersisted,
  persistenceFrozen,
  type PersistenceDiagnostic,
  type QuarantineEntry,
} from './persistGuard'

const BUNDLED_ID = 'quartz-alpha'
const BUNDLED_IDS = [BUNDLED_ID, 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite'] as const
const quartz = buildQuartzRecord()

type Loose = Record<string, any>

function importedFixture(): MineralRecord {
  const r = structuredClone(quartz)
  r.id = 'imported-fixture'
  r.bundled = false
  return r
}

function bareFixture(): MineralRecord {
  const r = importedFixture()
  r.properties = null
  r.raman = null
  r.geology = null
  r.sources = []
  return r
}

function loose(): Loose {
  return importedFixture() as unknown as Loose
}

function withoutKey(key: string): unknown {
  const r = loose()
  delete r[key]
  return r
}

function problemsText(raw: unknown): string {
  return classifyRecord(raw).problems.join(' | ')
}

const STRUCTURE_KEYS = [
  'lattice',
  'volume',
  'z',
  'spaceGroupName',
  'spaceGroupNumber',
  'crystalSystem',
  'symmetryOperations',
  'sites',
  'atoms',
  'densityDiffraction',
  'densityMeasured',
  'conditions',
  'provenance',
  'rawCif',
  'validation',
] as const

const LATTICE_KEYS = ['a', 'b', 'c', 'alpha', 'beta', 'gamma'] as const

const PROVENANCE_KINDS = [
  'experimental',
  'literature',
  'calculated',
  'illustrative',
  'encyclopedic',
  'unknown',
] as const

const CRYSTAL_SYSTEMS = [
  'triclinic',
  'monoclinic',
  'orthorhombic',
  'tetragonal',
  'trigonal',
  'hexagonal',
  'cubic',
] as const

class FakeStorage {
  map = new Map<string, string>()
  writes = 0
  removes = 0
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null
  }
  setItem(key: string, value: string): void {
    this.writes++
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.removes++
    this.map.delete(key)
  }
}

function envelope(state: unknown, version?: unknown): string {
  return JSON.stringify(version === undefined ? { state } : { state, version })
}

function guarded(storage: FakeStorage) {
  const s = createGuardedStorage(PERSIST_KEY, () => storage)
  if (!s) throw new Error('storage adapter was not created')
  return s
}

function codes(entries: QuarantineEntry[]): string[] {
  return entries.map((e) => e.code)
}

beforeEach(() => {
  beginRehydration()
})

describe('classifyRecord — valid records', () => {
  it('accepts the bundled quartz record unchanged', () => {
    const check = classifyRecord(quartz)
    expect(check.category).toBe('valid')
    expect(check.problems).toEqual([])
    expect(check.record).toBe(quartz)
  })

  it('accepts an imported record whose optional blocks are all null', () => {
    const r = bareFixture()
    const check = classifyRecord(r)
    expect(check.category).toBe('valid')
    expect(check.record).toBe(r)
  })

  it('accepts an imported record carrying complete properties, raman and geology blocks', () => {
    const r = importedFixture()
    expect(r.properties).not.toBeNull()
    expect(r.raman).not.toBeNull()
    expect(r.geology).not.toBeNull()
    expect(classifyRecord(r).category).toBe('valid')
  })

  it('returns the identical object reference rather than a repaired copy', () => {
    const r = importedFixture()
    const before = JSON.stringify(r)
    const check = classifyRecord(r)
    expect(check.record).toBe(r)
    expect(JSON.stringify(r)).toBe(before)
  })

  it('accepts every provenance kind in the six-kind taxonomy', () => {
    for (const kind of PROVENANCE_KINDS) {
      const r = loose()
      r.structure.provenance.kind = kind
      expect(classifyRecord(r).category, kind).toBe('valid')
    }
  })

  it('accepts every crystal system in the seven-system enumeration', () => {
    for (const system of CRYSTAL_SYSTEMS) {
      const r = loose()
      r.structure.crystalSystem = system
      expect(classifyRecord(r).category, system).toBe('valid')
    }
  })

  it('accepts null for each nullable structure field', () => {
    for (const key of ['z', 'spaceGroupNumber', 'densityDiffraction', 'densityMeasured', 'conditions']) {
      const r = loose()
      r.structure[key] = null
      expect(classifyRecord(r).category, key).toBe('valid')
    }
  })

  it('accepts a site with null wyckoff and null uij', () => {
    const r = loose()
    r.structure.sites[0].wyckoff = null
    r.structure.sites[0].uij = null
    expect(classifyRecord(r).category).toBe('valid')
  })

  it('accepts optional provenance fields that are explicitly undefined, as the curated data emits them', () => {
    const r = loose()
    r.structure.provenance.detail = undefined
    r.structure.provenance.license = undefined
    r.properties.hardness.provenance.detail = undefined
    r.properties.hardness.note = undefined
    expect(classifyRecord(r).problems).toEqual([])
    expect(classifyRecord(r).category).toBe('valid')
  })
})

describe('classifyRecord — legacy records', () => {
  it('classifies a structurally complete record without schemaVersion as legacy', () => {
    const r = withoutKey('schemaVersion')
    const check = classifyRecord(r)
    expect(check.category).toBe('legacy')
    expect(check.record).toBe(r as MineralRecord)
  })

  it('does not stamp schemaVersion onto a legacy record', () => {
    const r = loose()
    delete r.schemaVersion
    const check = classifyRecord(r)
    expect(check.record).toBe(r)
    expect('schemaVersion' in (check.record as object)).toBe(false)
  })

  it('leaves every other field of a legacy record byte-identical', () => {
    const r = loose()
    delete r.schemaVersion
    const expected = JSON.stringify(r)
    classifyRecord(r)
    expect(JSON.stringify(r)).toBe(expected)
  })
})

describe('classifyRecord — unsupported record versions', () => {
  it.each([
    ['2.0.0', 'a newer semver'],
    ['0.9.0', 'an older semver'],
    ['1.0.1', 'a patch bump'],
    ['', 'an empty string'],
  ])('quarantines schemaVersion %s (%s)', (value) => {
    const r = loose()
    r.schemaVersion = value
    const check = classifyRecord(r)
    expect(check.category).toBe('unsupported-version')
    expect(check.record).toBeNull()
    expect(problemsText(r)).toContain('schemaVersion')
  })

  it.each([[1], [null], [true], [['1.0.0']], [{ v: '1.0.0' }]])(
    'quarantines a non-string schemaVersion (%j)',
    (value) => {
      const r = loose()
      r.schemaVersion = value
      expect(classifyRecord(r).category).toBe('unsupported-version')
    },
  )

  it('reports unsupported version even when the record is also structurally broken', () => {
    const r = loose()
    r.schemaVersion = '9.9.9'
    delete r.structure
    const check = classifyRecord(r)
    expect(check.category).toBe('unsupported-version')
    expect(check.record).toBeNull()
  })
})

describe('classifyRecord — malformed records', () => {
  it.each([[null], [undefined], [42], ['a record'], [true], [[]], [() => 0]])(
    'rejects a non-object value (%j)',
    (value) => {
      const check = classifyRecord(value)
      expect(check.category).toBe('malformed')
      expect(check.record).toBeNull()
      expect(check.problems.length).toBeGreaterThan(0)
    },
  )

  it('rejects a record with no structure, keeping the raw value recoverable', () => {
    const r = withoutKey('structure')
    const check = classifyRecord(r)
    expect(check.category).toBe('malformed')
    expect(check.record).toBeNull()
    expect(problemsText(r)).toContain('structure')
  })

  it.each([
    ['id'],
    ['name'],
    ['formula'],
    ['accent'],
    ['bundled'],
    ['structure'],
    ['properties'],
    ['raman'],
    ['geology'],
    ['sources'],
  ])('rejects a record missing the required top-level field %s', (key) => {
    const check = classifyRecord(withoutKey(key))
    expect(check.category).toBe('malformed')
    expect(check.record).toBeNull()
    expect(problemsText(withoutKey(key))).toContain(key)
  })

  it.each([['id'], ['name'], ['formula'], ['accent']])('rejects an empty %s', (key) => {
    const r = loose()
    r[key] = ''
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['id', 7], ['name', null], ['formula', {}], ['accent', ['#fff']], ['bundled', 'false']])(
    'rejects a wrongly typed %s (%j)',
    (key, value) => {
      const r = loose()
      r[key] = value
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it.each([['sources', 'levien1980'], ['sources', [1, 2]], ['sources', [null]]])(
    'rejects a malformed sources list (%j)',
    (_key, value) => {
      const r = loose()
      r.sources = value
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it.each(STRUCTURE_KEYS)('rejects a structure missing %s', (key) => {
    const r = loose()
    delete r.structure[key]
    const check = classifyRecord(r)
    expect(check.category).toBe('malformed')
    expect(check.problems.join(' ')).toContain(key)
  })

  it.each(LATTICE_KEYS)('rejects a lattice missing %s', (key) => {
    const r = loose()
    delete r.structure.lattice[key]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each(LATTICE_KEYS)('rejects a non-numeric lattice %s', (key) => {
    const r = loose()
    r.structure.lattice[key] = '4.913'
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([[NaN], [Infinity], [-Infinity], [null], ['4.9']])(
    'rejects a non-finite or wrongly typed lattice constant (%j)',
    (value) => {
      const r = loose()
      r.structure.lattice.a = value
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it.each([
    ['volume', '113'],
    ['volume', NaN],
    ['spaceGroupName', 152],
    ['rawCif', null],
    ['z', '3'],
    ['spaceGroupNumber', '152'],
    ['densityDiffraction', '2.65'],
    ['densityMeasured', false],
    ['conditions', 42],
  ])('rejects a wrongly typed structure.%s (%j)', (key, value) => {
    const r = loose()
    r.structure[key] = value
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['atoms'], ['sites'], ['symmetryOperations']])('rejects an empty %s array', (key) => {
    const r = loose()
    r.structure[key] = []
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['atoms', 'x'], ['sites', {}], ['symmetryOperations', [1]]])(
    'rejects a malformed %s collection (%j)',
    (key, value) => {
      const r = loose()
      r.structure[key] = value
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it('rejects an unknown crystal system', () => {
    const r = loose()
    r.structure.crystalSystem = 'amorphous'
    expect(classifyRecord(r).category).toBe('malformed')
    expect(problemsText(r)).toContain('crystalSystem')
  })

  it.each([['id'], ['element'], ['label'], ['fract'], ['siteIndex'], ['occupancy']])(
    'rejects a unit-cell atom missing %s',
    (key) => {
      const r = loose()
      delete r.structure.atoms[0][key]
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it.each([[2], [4], [0]])('rejects an atom fract of length %i', (n) => {
    const r = loose()
    r.structure.atoms[0].fract = Array.from({ length: n }, () => 0.1)
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects an atom fract containing a numeric string', () => {
    const r = loose()
    r.structure.atoms[0].fract = [0.1, '0.2', 0.3]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['label'], ['element'], ['fract'], ['occupancy'], ['multiplicity'], ['wyckoff'], ['uij']])(
    'rejects a cif site missing %s',
    (key) => {
      const r = loose()
      delete r.structure.sites[0][key]
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it.each([[5], [7]])('rejects a site uij of length %i', (n) => {
    const r = loose()
    r.structure.sites[0].uij = Array.from({ length: n }, () => 0.01)
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a site wyckoff that is not a string or null', () => {
    const r = loose()
    r.structure.sites[0].wyckoff = 3
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['errors'], ['warnings'], ['info']])('rejects a validation report missing %s', (key) => {
    const r = loose()
    delete r.structure.validation[key]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a validation report whose errors are not strings', () => {
    const r = loose()
    r.structure.validation.errors = [42]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a structure with no provenance', () => {
    const r = loose()
    delete r.structure.provenance
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a provenance with no source', () => {
    const r = loose()
    delete r.structure.provenance.source
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['theoretical'], ['simulated'], ['EXPERIMENTAL'], [''], [null], [7]])(
    'quarantines an unrecognized provenance.kind (%j) before it can reach ProvenanceBadge',
    (kind) => {
      const r = loose()
      r.structure.provenance.kind = kind
      const check = classifyRecord(r)
      expect(check.category).toBe('malformed')
      expect(check.record).toBeNull()
      expect(problemsText(r)).toContain('provenance.kind')
    },
  )

  it('rejects a provenance whose optional artifact fields are wrongly typed', () => {
    const r = loose()
    r.structure.provenance.sha256 = 12345
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('accepts a provenance that omits every optional artifact field', () => {
    const r = loose()
    r.structure.provenance = { kind: 'unknown', source: 'hand-entered' }
    expect(classifyRecord(r).category).toBe('valid')
  })
})

describe('classifyRecord — optional blocks are null-or-complete', () => {
  const PROPERTY_KEYS = [
    'hardness',
    'density',
    'luster',
    'streak',
    'fracture',
    'cleavage',
    'tenacity',
    'diaphaneity',
    'piezoelectric',
    'meltingPoint',
    'phaseTransition',
    'optical',
    'oxidationStates',
    'bonding',
  ] as const

  it.each(PROPERTY_KEYS)('rejects the whole record when properties.%s is missing', (key) => {
    const r = loose()
    delete r.properties[key]
    const check = classifyRecord(r)
    expect(check.category).toBe('malformed')
    expect(check.record).toBeNull()
    expect(check.problems.join(' ')).toContain(key)
  })

  it('rejects a properties block that is an empty object rather than null', () => {
    const r = loose()
    r.properties = {}
    expect(classifyRecord(r).record).toBeNull()
  })

  it('rejects a PropertyValue missing its provenance', () => {
    const r = loose()
    delete r.properties.density.provenance
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a PropertyValue whose value is a number instead of a string', () => {
    const r = loose()
    r.properties.hardness.value = 7
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects an optical array containing a malformed entry', () => {
    const r = loose()
    r.properties.optical = [{ label: 'Refractive index' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects an oxidationStates entry missing its state', () => {
    const r = loose()
    r.properties.oxidationStates = [{ element: 'Si' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a bonding block missing its text', () => {
    const r = loose()
    delete r.properties.bonding.text
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a nested unknown provenance.kind inside properties', () => {
    const r = loose()
    r.properties.hardness.provenance.kind = 'theoretical'
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([
    ['peaks'],
    ['positionsProvenance'],
    ['symmetryProvenance'],
    ['shapeProvenance'],
    ['note'],
    ['excitationNm'],
  ])('rejects the whole record when raman.%s is missing', (key) => {
    const r = loose()
    delete r.raman[key]
    expect(classifyRecord(r).record).toBeNull()
  })

  it('rejects a raman dataset with no peaks', () => {
    const r = loose()
    r.raman.peaks = []
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it.each([['position'], ['weak'], ['relIntensity'], ['fwhm'], ['symmetry'], ['mode']])(
    'rejects a raman peak missing %s',
    (key) => {
      const r = loose()
      delete r.raman.peaks[0][key]
      expect(classifyRecord(r).category).toBe('malformed')
    },
  )

  it('rejects a raman peak whose position is not finite', () => {
    const r = loose()
    r.raman.peaks[0].position = NaN
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a raman peak whose weak flag is a string', () => {
    const r = loose()
    r.raman.peaks[0].weak = 'false'
    expect(classifyRecord(r).category).toBe('malformed')
  })

  const GEOLOGY_KEYS = [
    'occurrence',
    'formation',
    'stabilityNote',
    'polymorphs',
    'varieties',
    'uses',
    'localities',
    'provenance',
  ] as const

  it.each(GEOLOGY_KEYS)('rejects the whole record when geology.%s is missing', (key) => {
    const r = loose()
    delete r.geology[key]
    expect(classifyRecord(r).record).toBeNull()
  })

  it('rejects a geology block that is an empty object rather than null', () => {
    const r = loose()
    r.geology = {}
    expect(classifyRecord(r).record).toBeNull()
  })

  it('rejects an occurrence entry missing its title', () => {
    const r = loose()
    r.geology.occurrence = [{ text: 'Granitic pegmatites' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a polymorph entry missing its stability', () => {
    const r = loose()
    r.geology.polymorphs = [{ name: 'β-quartz', formula: 'SiO2' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a variety entry missing its color', () => {
    const r = loose()
    r.geology.varieties = [{ name: 'Amethyst', cause: 'Fe irradiation' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a locality entry missing its note', () => {
    const r = loose()
    r.geology.localities = [{ name: 'Minas Gerais' }]
    expect(classifyRecord(r).category).toBe('malformed')
  })

  it('rejects a non-string uses entry', () => {
    const r = loose()
    r.geology.uses = [42]
    expect(classifyRecord(r).category).toBe('malformed')
  })
})

describe('classifyRecord — recoverable records preserve unknown fields', () => {
  it('classifies a record with an unrecognized top-level field as recoverable', () => {
    const r = loose()
    r.quantities = { latticeA: { status: 'present', value: 4.913 } }
    const check = classifyRecord(r)
    expect(check.category).toBe('recoverable')
    expect(check.record).toBe(r)
  })

  it('preserves the unknown field verbatim on the accepted record', () => {
    const r = loose()
    r.quantities = { latticeA: { status: 'present', value: 4.913, literal: '4.913(2)' } }
    const check = classifyRecord(r)
    expect((check.record as unknown as Loose).quantities).toEqual(r.quantities)
  })

  it('names every unrecognized field in the problem list', () => {
    const r = loose()
    r.alphaField = 1
    r.betaField = { nested: true }
    const text = classifyRecord(r).problems.join(' ')
    expect(text).toContain('alphaField')
    expect(text).toContain('betaField')
  })

  it('preserves unknown nested fields even when the category stays valid', () => {
    const r = loose()
    r.structure.futureBlock = { note: 'from a later milestone' }
    const check = classifyRecord(r)
    expect(check.record).toBe(r)
    expect((check.record as unknown as Loose).structure.futureBlock).toEqual({
      note: 'from a later milestone',
    })
  })

  it('never strips an unknown field from a legacy record', () => {
    const r = loose()
    delete r.schemaVersion
    r.extra = [1, 2, 3]
    const check = classifyRecord(r)
    expect(check.category).toBe('recoverable')
    expect((check.record as unknown as Loose).extra).toEqual([1, 2, 3])
  })

  it('does not treat a known field with an unusual value as an unknown field', () => {
    const r = loose()
    r.formula = 'SiO2 · 0.5H2O'
    expect(classifyRecord(r).category).toBe('valid')
  })
})

describe('classifyRecord — no scientific value is repaired or fabricated', () => {
  it('keeps a null z as null rather than substituting 1', () => {
    const r = loose()
    r.structure.z = null
    const check = classifyRecord(r)
    expect(check.record!.structure.z).toBeNull()
  })

  it('keeps a null densityDiffraction as null rather than substituting 0', () => {
    const r = loose()
    r.structure.densityDiffraction = null
    expect(classifyRecord(r).record!.structure.densityDiffraction).toBeNull()
  })

  it('keeps partial occupancy exactly as stored', () => {
    const r = loose()
    r.structure.sites[0].occupancy = 0.5
    r.structure.atoms[0].occupancy = 0.5
    const check = classifyRecord(r)
    expect(check.record!.structure.sites[0].occupancy).toBe(0.5)
    expect(check.record!.structure.atoms[0].occupancy).toBe(0.5)
  })

  it('does not enforce the exchange schema occupancy ceiling', () => {
    const r = loose()
    r.structure.sites[0].occupancy = 1.5
    const check = classifyRecord(r)
    expect(check.record).toBe(r)
    expect(check.record!.structure.sites[0].occupancy).toBe(1.5)
  })

  it('does not enforce the exchange schema lattice positivity range', () => {
    const r = loose()
    r.structure.lattice.a = 0
    expect(classifyRecord(r).record!.structure.lattice.a).toBe(0)
  })

  it('does not enforce the exchange schema fractional-coordinate range', () => {
    const r = loose()
    r.structure.atoms[0].fract = [1.5, -0.25, 0.3]
    expect(classifyRecord(r).record!.structure.atoms[0].fract).toEqual([1.5, -0.25, 0.3])
  })

  it('does not enforce the exchange schema formula pattern', () => {
    const r = loose()
    r.formula = 'not a formula'
    expect(classifyRecord(r).record!.formula).toBe('not a formula')
  })

  it('does not enforce the exchange schema accent hex pattern', () => {
    const r = loose()
    r.accent = 'rebeccapurple'
    expect(classifyRecord(r).record!.accent).toBe('rebeccapurple')
  })

  it('does not enforce the exchange schema sha256 pattern', () => {
    const r = loose()
    r.structure.provenance.sha256 = 'not-a-digest'
    expect(classifyRecord(r).record!.structure.provenance.sha256).toBe('not-a-digest')
  })

  it('preserves a full-precision lattice constant bit for bit', () => {
    const r = loose()
    r.structure.lattice.a = 4.913412345678901
    expect(classifyRecord(r).record!.structure.lattice.a).toBe(4.913412345678901)
  })
})

describe('guardPersistedState — envelope state shape', () => {
  it.each([[undefined], [null]])('returns an empty result for %j', (raw) => {
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(result.quarantine).toEqual([])
    expect(result.diagnostics).toEqual([])
    expect(result.compareSlots).toBeNull()
  })

  it.each([[42], ['state'], [[]], [true]])('quarantines a non-object state (%j)', (raw) => {
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(result.quarantine).toHaveLength(1)
    expect(result.quarantine[0].raw).toBe(raw)
    expect(result.quarantine[0].code).toBe('state-shape')
    expect(result.diagnostics.some((d) => d.severity === 'danger')).toBe(true)
    expect(persistenceFrozen()).toBe(true)
  })

  it('does not freeze persistence for a readable state', () => {
    guardPersistedState({ imported: [bareFixture()] }, BUNDLED_IDS)
    expect(persistenceFrozen()).toBe(false)
  })
})

describe('guardPersistedState — imported records', () => {
  it('returns an empty list when imported is absent', () => {
    expect(guardPersistedState({}, BUNDLED_IDS).imported).toEqual([])
  })

  it('quarantines the raw value when imported is not an array', () => {
    const raw = { imported: 'not an array' }
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(result.quarantine).toHaveLength(1)
    expect(result.quarantine[0].raw).toBe(raw.imported)
    expect(result.quarantine[0].code).toBe('imported-shape')
  })

  it('keeps valid records in their original order and by reference', () => {
    const a = bareFixture()
    const b = { ...bareFixture(), id: 'second' }
    const result = guardPersistedState({ imported: [a, b] }, BUNDLED_IDS)
    expect(result.imported).toEqual([a, b])
    expect(result.imported[0]).toBe(a)
    expect(result.imported[1]).toBe(b)
    expect(result.quarantine).toEqual([])
  })

  it('separates accepted from quarantined records without losing either', () => {
    const good = bareFixture()
    const bad = loose()
    delete bad.structure
    const result = guardPersistedState({ imported: [good, bad] }, BUNDLED_IDS)
    expect(result.imported).toEqual([good])
    expect(result.quarantine).toHaveLength(1)
    expect(result.quarantine[0].raw).toBe(bad)
    expect(result.quarantine[0].index).toBe(1)
    expect(result.quarantine[0].recordId).toBe('imported-fixture')
    expect(result.quarantine[0].code).toBe('record-malformed')
  })

  it('reports one danger diagnostic per quarantined record', () => {
    const bad = loose()
    delete bad.structure
    const result = guardPersistedState({ imported: [bad] }, BUNDLED_IDS)
    const danger = result.diagnostics.filter((d) => d.severity === 'danger')
    expect(danger).toHaveLength(1)
    expect(danger[0].message).toContain('imported-fixture')
  })

  it('quarantines a record whose schemaVersion is unsupported', () => {
    const r = loose()
    r.schemaVersion = '2.0.0'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-unsupported-version'])
    expect(result.quarantine[0].raw).toBe(r)
  })

  it('quarantines an imported record that claims to be bundled, which would otherwise vanish on save', () => {
    const r = bareFixture()
    r.bundled = true
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-bundled-flag'])
    expect(result.quarantine[0].raw).toBe(r)
  })

  it('quarantines an imported record that collides with the bundled record id', () => {
    const r = bareFixture()
    r.id = BUNDLED_ID
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
  })

  it('quarantines an imported record that collides with the second bundled mineral id', () => {
    const r = bareFixture()
    r.id = 'halite'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
    expect(result.quarantine[0].reason).toContain('halite')
  })

  it('quarantines an imported record that collides with the third bundled mineral id', () => {
    const r = bareFixture()
    r.id = 'calcite'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
    expect(result.quarantine[0].reason).toContain('calcite')
  })

  it('quarantines an imported record that collides with the fourth bundled mineral id', () => {
    const r = bareFixture()
    r.id = 'beryl'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
    expect(result.quarantine[0].reason).toContain('beryl')
  })

  it('quarantines an imported record that collides with the fifth bundled mineral id', () => {
    const r = bareFixture()
    r.id = 'rutile'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
    expect(result.quarantine[0].reason).toContain('rutile')
  })

  it('quarantines an imported record that collides with the sixth bundled mineral id', () => {
    const r = bareFixture()
    r.id = 'gypsum'
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual(['record-duplicate-bundled-id'])
    expect(result.quarantine[0].raw).toBe(r)
    expect(result.quarantine[0].reason).toContain('gypsum')
  })

  it('quarantines a collision with any bundled id in the same payload', () => {
    const a = bareFixture()
    a.id = BUNDLED_ID
    const b = bareFixture()
    b.id = 'halite'
    const c = bareFixture()
    c.id = 'calcite'
    const d = bareFixture()
    d.id = 'beryl'
    const e = bareFixture()
    e.id = 'rutile'
    const f = bareFixture()
    f.id = 'gypsum'
    const result = guardPersistedState({ imported: [a, b, c, d, e, f] }, BUNDLED_IDS)
    expect(result.imported).toEqual([])
    expect(codes(result.quarantine)).toEqual([
      'record-duplicate-bundled-id',
      'record-duplicate-bundled-id',
      'record-duplicate-bundled-id',
      'record-duplicate-bundled-id',
      'record-duplicate-bundled-id',
      'record-duplicate-bundled-id',
    ])
    expect(result.quarantine.map((q) => q.recordId)).toEqual([
      BUNDLED_ID,
      'halite',
      'calcite',
      'beryl',
      'rutile',
      'gypsum',
    ])
  })

  it('still accepts an imported record whose id matches no bundled mineral', () => {
    const r = bareFixture()
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toHaveLength(1)
    expect(result.quarantine).toEqual([])
  })

  it('accepts legacy records without stamping them', () => {
    const r = loose()
    delete r.schemaVersion
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toHaveLength(1)
    expect('schemaVersion' in (result.imported[0] as object)).toBe(false)
  })

  it('accepts recoverable records and warns about the unknown fields', () => {
    const r = loose()
    r.futureField = { a: 1 }
    const result = guardPersistedState({ imported: [r] }, BUNDLED_IDS)
    expect(result.imported).toEqual([r])
    const warning = result.diagnostics.filter((d) => d.severity === 'warning')
    expect(warning).toHaveLength(1)
    expect(warning[0].message).toContain('futureField')
    expect(result.quarantine).toEqual([])
  })

  it('loses nothing: accepted records plus quarantined raws reconstruct the original array', () => {
    const good = bareFixture()
    const bad = loose()
    delete bad.structure
    const unsupported = loose()
    unsupported.schemaVersion = '3.0.0'
    const original = [good, bad, unsupported]
    const result = guardPersistedState({ imported: original }, BUNDLED_IDS)
    const recovered = original.map((entry) =>
      result.imported.includes(entry as MineralRecord)
        ? entry
        : result.quarantine.find((q) => q.raw === entry)?.raw,
    )
    expect(recovered).toEqual(original)
  })
})

describe('guardPersistedState — display, activeId and compareSlots', () => {
  it('passes display through by reference so the store can merge it over defaults', () => {
    const display = { bloom: false, atomScale: 0.9 }
    expect(guardPersistedState({ display }, BUNDLED_IDS).display).toBe(display)
  })

  it('passes activeId through verbatim', () => {
    expect(guardPersistedState({ activeId: 'imported-fixture' }, BUNDLED_IDS).activeId).toBe(
      'imported-fixture',
    )
  })

  it('passes a compareSlots array through by reference', () => {
    const slots = ['quartz-alpha', null, 'imported-fixture']
    expect(guardPersistedState({ compareSlots: slots }, BUNDLED_IDS).compareSlots).toBe(slots)
  })

  it('reports null compareSlots when absent so the store keeps its current slots', () => {
    expect(guardPersistedState({}, BUNDLED_IDS).compareSlots).toBeNull()
  })

  it('quarantines a compareSlots value that is not an array instead of crashing on .map', () => {
    const raw = { compareSlots: 'quartz-alpha' }
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.compareSlots).toBeNull()
    expect(result.quarantine[0].raw).toBe(raw.compareSlots)
    expect(result.quarantine[0].code).toBe('compare-slots-shape')
  })

  it('quarantines a display value that is not an object', () => {
    const raw = { display: 'high' }
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.display).toBeUndefined()
    expect(result.quarantine[0].code).toBe('display-shape')
    expect(result.quarantine[0].raw).toBe('high')
  })

  it('quarantines an activeId that is not a string', () => {
    const raw = { activeId: 17 }
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.activeId).toBeUndefined()
    expect(result.quarantine[0].code).toBe('active-id-shape')
    expect(result.quarantine[0].raw).toBe(17)
  })

  it('does not freeze persistence for a recoverable field-level problem', () => {
    guardPersistedState({ compareSlots: 'quartz-alpha' }, BUNDLED_IDS)
    expect(persistenceFrozen()).toBe(false)
  })
})

describe('guardPersistedState — quarantine carry-forward and idempotence', () => {
  it('carries an existing quarantine forward verbatim', () => {
    const prior: QuarantineEntry[] = [
      { raw: { broken: true }, code: 'record-malformed', reason: 'kept', recordId: 'x', index: 0 },
    ]
    const result = guardPersistedState({ quarantine: prior }, BUNDLED_IDS)
    expect(result.quarantine).toEqual(prior)
    expect(result.quarantine[0]).toBe(prior[0])
  })

  it('appends new quarantine entries after the carried-forward ones', () => {
    const prior: QuarantineEntry[] = [
      { raw: { old: true }, code: 'record-malformed', reason: 'kept', recordId: 'old', index: 0 },
    ]
    const bad = loose()
    delete bad.structure
    const result = guardPersistedState({ quarantine: prior, imported: [bad] }, BUNDLED_IDS)
    expect(result.quarantine).toHaveLength(2)
    expect(result.quarantine[0]).toBe(prior[0])
    expect(result.quarantine[1].raw).toBe(bad)
  })

  it('quarantines a carried-forward quarantine that is not an array', () => {
    const raw = { quarantine: { broken: true } }
    const result = guardPersistedState(raw, BUNDLED_IDS)
    expect(result.quarantine).toHaveLength(1)
    expect(result.quarantine[0].code).toBe('quarantine-shape')
    expect(result.quarantine[0].raw).toBe(raw.quarantine)
  })

  it('is idempotent: re-guarding the persisted result changes nothing', () => {
    const good = bareFixture()
    const bad = loose()
    delete bad.structure
    const first = guardPersistedState({ imported: [good, bad] }, BUNDLED_IDS)
    const persisted = {
      display: undefined,
      activeId: good.id,
      compareSlots: [good.id, null, null],
      imported: first.imported,
      quarantine: first.quarantine,
    }
    const second = guardPersistedState(persisted, BUNDLED_IDS)
    expect(second.imported).toEqual(first.imported)
    expect(second.quarantine).toEqual(first.quarantine)
    expect(second.diagnostics).toEqual([])
  })

  it('does not re-report carried-forward quarantine entries as new diagnostics', () => {
    const prior: QuarantineEntry[] = [
      { raw: { old: true }, code: 'record-malformed', reason: 'kept', recordId: 'old', index: 0 },
    ]
    const result = guardPersistedState({ quarantine: prior }, BUNDLED_IDS)
    expect(result.diagnostics).toEqual([])
  })
})

describe('migratePersisted', () => {
  it('returns the identical state reference for a legacy numeric version', () => {
    const state = { imported: [bareFixture()], activeId: 'imported-fixture' }
    expect(migratePersisted(state, 0)).toBe(state)
  })

  it('returns the identical state reference when already at the current version', () => {
    const state = { imported: [] }
    expect(migratePersisted(state, PERSIST_VERSION)).toBe(state)
  })

  it('does not add, remove or alter any field', () => {
    const state = { imported: [bareFixture()], display: { bloom: false }, extra: 1 }
    const before = JSON.stringify(state)
    migratePersisted(state, 0)
    expect(JSON.stringify(state)).toBe(before)
  })

  it('preserves imported records across the migration', () => {
    const record = bareFixture()
    const migrated = migratePersisted({ imported: [record] }, 0) as { imported: MineralRecord[] }
    expect(migrated.imported).toHaveLength(1)
    expect(migrated.imported[0]).toBe(record)
  })

  it('is idempotent across repeated migration', () => {
    const state = { imported: [bareFixture()] }
    expect(migratePersisted(migratePersisted(state, 0), 0)).toBe(state)
  })

  it('notes the envelope upgrade once, as information rather than an error', () => {
    migratePersisted({ imported: [] }, 0)
    const result = guardPersistedState({}, BUNDLED_IDS)
    const notes = result.diagnostics.filter((d) => d.code === 'envelope-legacy')
    expect(notes).toHaveLength(1)
    expect(notes[0].severity).toBe('info')
  })

  it('emits no upgrade note when the envelope is already current', () => {
    migratePersisted({ imported: [] }, PERSIST_VERSION)
    expect(guardPersistedState({}, BUNDLED_IDS).diagnostics).toEqual([])
  })
})

describe('createGuardedStorage — reading the envelope', () => {
  it('returns null when the key is absent', () => {
    const storage = new FakeStorage()
    expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
    expect(persistenceFrozen()).toBe(false)
  })

  it('returns the parsed envelope for a current-version payload', () => {
    const storage = new FakeStorage()
    const state = { imported: [] }
    storage.setItem(PERSIST_KEY, envelope(state, PERSIST_VERSION))
    expect(guarded(storage).getItem(PERSIST_KEY)).toEqual({ state, version: PERSIST_VERSION })
  })

  it('returns the parsed envelope for a legacy payload with no version field', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }))
    expect(guarded(storage).getItem(PERSIST_KEY)).toEqual({ state: { imported: [] } })
    expect(persistenceFrozen()).toBe(false)
  })

  it('returns the parsed envelope for a numeric version below the current one', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, 0))
    expect(guarded(storage).getItem(PERSIST_KEY)).toEqual({ state: { imported: [] }, version: 0 })
  })

  it('preserves the raw text byte for byte when the JSON is unparseable', () => {
    const storage = new FakeStorage()
    const corrupt = '{"state":{"imported":[{broken'
    storage.setItem(PERSIST_KEY, corrupt)
    expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
    expect(storage.getItem(PERSIST_KEY)).toBe(corrupt)
    expect(persistenceFrozen()).toBe(true)
  })

  it('reports a danger diagnostic naming the key when the JSON is unparseable', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, 'not json')
    guarded(storage).getItem(PERSIST_KEY)
    const diagnostics = guardPersistedState({}, BUNDLED_IDS).diagnostics
    expect(diagnostics.some((d) => d.severity === 'danger' && d.message.includes(PERSIST_KEY))).toBe(
      true,
    )
  })

  it.each([['"a string"'], ['42'], ['[]'], ['true'], ['null']])(
    'freezes and reports a non-object envelope (%s)',
    (text) => {
      const storage = new FakeStorage()
      storage.setItem(PERSIST_KEY, text)
      expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
      expect(storage.getItem(PERSIST_KEY)).toBe(text)
      expect(persistenceFrozen()).toBe(true)
    },
  )

  it('freezes and reports an envelope with no state property', () => {
    const storage = new FakeStorage()
    const text = JSON.stringify({ version: PERSIST_VERSION })
    storage.setItem(PERSIST_KEY, text)
    expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
    expect(storage.getItem(PERSIST_KEY)).toBe(text)
    expect(persistenceFrozen()).toBe(true)
  })

  it.each([['1'], [null], [[]], [{}]])('freezes on a non-numeric version (%j)', (version) => {
    const storage = new FakeStorage()
    const text = envelope({ imported: [] }, version)
    storage.setItem(PERSIST_KEY, text)
    expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
    expect(storage.getItem(PERSIST_KEY)).toBe(text)
    expect(persistenceFrozen()).toBe(true)
  })

  it('freezes on an envelope version newer than this build understands', () => {
    const storage = new FakeStorage()
    const text = envelope({ imported: [bareFixture()] }, PERSIST_VERSION + 1)
    storage.setItem(PERSIST_KEY, text)
    expect(guarded(storage).getItem(PERSIST_KEY)).toBeNull()
    expect(storage.getItem(PERSIST_KEY)).toBe(text)
    expect(persistenceFrozen()).toBe(true)
  })

  it('names both versions in the unsupported-version diagnostic', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, PERSIST_VERSION + 3))
    guarded(storage).getItem(PERSIST_KEY)
    const message = guardPersistedState({}, BUNDLED_IDS).diagnostics.map((d) => d.message).join(' ')
    expect(message).toContain(String(PERSIST_VERSION + 3))
    expect(message).toContain(String(PERSIST_VERSION))
  })

  it('does not freeze on a version equal to the current one', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, PERSIST_VERSION))
    guarded(storage).getItem(PERSIST_KEY)
    expect(persistenceFrozen()).toBe(false)
  })
})

describe('createGuardedStorage — writing and deleting', () => {
  it('writes the serialized envelope when persistence is not frozen', () => {
    const storage = new FakeStorage()
    guarded(storage).setItem(PERSIST_KEY, { state: { imported: [] }, version: PERSIST_VERSION })
    expect(JSON.parse(storage.getItem(PERSIST_KEY)!)).toEqual({
      state: { imported: [] },
      version: PERSIST_VERSION,
    })
  })

  it('round-trips an envelope through setItem and getItem', () => {
    const storage = new FakeStorage()
    const adapter = guarded(storage)
    const value = { state: { imported: [bareFixture()] }, version: PERSIST_VERSION }
    adapter.setItem(PERSIST_KEY, value)
    expect(adapter.getItem(PERSIST_KEY)).toEqual(value)
  })

  it('never writes once persistence is frozen', () => {
    const storage = new FakeStorage()
    const corrupt = '{"state":'
    storage.setItem(PERSIST_KEY, corrupt)
    const adapter = guarded(storage)
    adapter.getItem(PERSIST_KEY)
    const writesBefore = storage.writes
    adapter.setItem(PERSIST_KEY, { state: { imported: [] }, version: PERSIST_VERSION })
    expect(storage.writes).toBe(writesBefore)
    expect(storage.getItem(PERSIST_KEY)).toBe(corrupt)
  })

  it('never deletes the legacy key, even when asked to', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, PERSIST_VERSION))
    guarded(storage).removeItem(PERSIST_KEY)
    expect(storage.removes).toBe(0)
    expect(storage.getItem(PERSIST_KEY)).not.toBeNull()
  })

  it('never deletes the legacy key while frozen', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, 'corrupt')
    const adapter = guarded(storage)
    adapter.getItem(PERSIST_KEY)
    adapter.removeItem(PERSIST_KEY)
    expect(storage.getItem(PERSIST_KEY)).toBe('corrupt')
  })

  it('returns undefined when the underlying storage is unavailable', () => {
    expect(
      createGuardedStorage(PERSIST_KEY, () => {
        throw new Error('localStorage is not available')
      }),
    ).toBeUndefined()
  })

  it('writes to the key it was given, not to a renamed key', () => {
    const storage = new FakeStorage()
    guarded(storage).setItem(PERSIST_KEY, { state: {}, version: PERSIST_VERSION })
    expect([...storage.map.keys()]).toEqual([PERSIST_KEY])
  })
})

describe('beginRehydration', () => {
  it('clears the frozen flag and pending diagnostics from a previous hydration', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, 'corrupt')
    guarded(storage).getItem(PERSIST_KEY)
    expect(persistenceFrozen()).toBe(true)
    beginRehydration()
    expect(persistenceFrozen()).toBe(false)
    expect(guardPersistedState({}, BUNDLED_IDS).diagnostics).toEqual([])
  })

  it('allows writes again after a successful rehydration', () => {
    const storage = new FakeStorage()
    storage.setItem(PERSIST_KEY, 'corrupt')
    const adapter = guarded(storage)
    adapter.getItem(PERSIST_KEY)
    beginRehydration()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, PERSIST_VERSION))
    adapter.setItem(PERSIST_KEY, { state: { imported: [] }, version: PERSIST_VERSION })
    expect(storage.getItem(PERSIST_KEY)).not.toBe('corrupt')
  })
})

describe('persistence constants', () => {
  it('keeps the legacy localStorage key name', () => {
    expect(PERSIST_KEY).toBe('mineralverse-v1')
  })

  it('starts the envelope version at 1', () => {
    expect(PERSIST_VERSION).toBe(1)
  })
})

describe('createGuardedStorage — write failures', () => {
  // Models Chromium's CachedStorageArea::SetItem, which rejects the write when
  // the quota is exceeded and leaves the previously stored value in place.
  class FlakyStorage extends FakeStorage {
    failWith: Error | null = null
    attempts = 0
    setItem(key: string, value: string): void {
      this.attempts++
      if (this.failWith) throw this.failWith
      super.setItem(key, value)
    }
  }

  function quotaExceeded(): Error {
    const error = new Error(
      "Failed to execute 'setItem' on 'Storage': Setting the value of 'mineralverse-v1' exceeded the quota.",
    )
    error.name = 'QuotaExceededError'
    return error
  }

  function watched(storage: FlakyStorage) {
    const failures: PersistenceDiagnostic[] = []
    const adapter = createGuardedStorage(PERSIST_KEY, () => storage, (diagnostic) => {
      failures.push(diagnostic)
    })
    if (!adapter) throw new Error('storage adapter was not created')
    return { adapter, failures }
  }

  function payload(imported: MineralRecord[]) {
    return { state: { imported }, version: PERSIST_VERSION }
  }

  it('persists normally without reporting a failure', () => {
    const storage = new FlakyStorage()
    const { adapter, failures } = watched(storage)
    const value = payload([bareFixture()])
    adapter.setItem(PERSIST_KEY, value)
    expect(storage.writes).toBe(1)
    expect(JSON.parse(storage.getItem(PERSIST_KEY)!)).toEqual(value)
    expect(failures).toEqual([])
  })

  it('does not propagate QuotaExceededError to the caller', () => {
    const storage = new FlakyStorage()
    storage.setItem(PERSIST_KEY, envelope({ imported: [] }, PERSIST_VERSION))
    storage.failWith = quotaExceeded()
    const { adapter } = watched(storage)
    expect(() => adapter.setItem(PERSIST_KEY, payload([importedFixture()]))).not.toThrow()
  })

  it('leaves the previously persisted payload byte-for-byte intact', () => {
    const storage = new FlakyStorage()
    const saved = envelope({ imported: [bareFixture()] }, PERSIST_VERSION)
    storage.setItem(PERSIST_KEY, saved)
    storage.failWith = quotaExceeded()
    const { adapter } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture(), bareFixture()]))
    expect(storage.getItem(PERSIST_KEY)).toBe(saved)
    expect(storage.removes).toBe(0)
  })

  it('warns that the session holds unsaved data and a backup should be exported', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(failures).toHaveLength(1)
    expect(failures[0].severity).toBe('danger')
    expect(failures[0].message).toMatch(/could not be saved/i)
    expect(failures[0].message).toMatch(/unsaved/i)
    expect(failures[0].message).toMatch(/backup/i)
    expect(failures[0].message).toContain('QuotaExceededError')
  })

  it('reports storage exceptions other than QuotaExceededError', () => {
    const storage = new FlakyStorage()
    storage.failWith = new Error('The operation is insecure.')
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([]))
    expect(failures).toHaveLength(1)
    expect(failures[0].severity).toBe('danger')
    expect(failures[0].message).toContain('The operation is insecure.')
  })

  it('reports a rejection that is not an Error object', () => {
    const storage = new FlakyStorage()
    storage.failWith = 'disk full' as unknown as Error
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([]))
    expect(failures).toHaveLength(1)
    expect(failures[0].message).toContain('disk full')
  })

  it('falls back to the error name when the message is empty', () => {
    const storage = new FlakyStorage()
    const error = new Error('')
    error.name = 'QuotaExceededError'
    storage.failWith = error
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([]))
    expect(failures).toHaveLength(1)
    expect(failures[0].message).toContain('QuotaExceededError')
  })

  it('notifies once per outage rather than on every failed write', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(failures).toHaveLength(1)
  })

  it('keeps attempting writes during an outage so recovery needs no reload', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(storage.attempts).toBe(2)
    expect(failures).toHaveLength(1)
  })

  it('persists again once storage accepts writes, and warns again on a later outage', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const { adapter, failures } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(failures).toHaveLength(1)

    storage.failWith = null
    const recovered = payload([importedFixture(), bareFixture()])
    adapter.setItem(PERSIST_KEY, recovered)
    expect(JSON.parse(storage.getItem(PERSIST_KEY)!)).toEqual(recovered)
    expect(failures).toHaveLength(1)

    storage.failWith = quotaExceeded()
    adapter.setItem(PERSIST_KEY, payload([]))
    expect(failures).toHaveLength(2)
  })

  it('does not report a write failure while persistence is frozen', () => {
    const storage = new FlakyStorage()
    storage.setItem(PERSIST_KEY, '{"state":')
    storage.failWith = quotaExceeded()
    const { adapter, failures } = watched(storage)
    adapter.getItem(PERSIST_KEY)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(storage.attempts).toBe(1)
    expect(failures).toEqual([])
  })

  it('does not leak write failures into the rehydration diagnostics', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const { adapter } = watched(storage)
    adapter.setItem(PERSIST_KEY, payload([importedFixture()]))
    expect(guardPersistedState({}, BUNDLED_IDS).diagnostics).toEqual([])
  })

  it('swallows the failure even when no listener is supplied', () => {
    const storage = new FlakyStorage()
    storage.failWith = quotaExceeded()
    const adapter = guarded(storage)
    expect(() => adapter.setItem(PERSIST_KEY, payload([]))).not.toThrow()
    expect(storage.getItem(PERSIST_KEY)).toBeNull()
  })
})