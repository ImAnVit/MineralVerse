import type { PersistStorage, StorageValue } from 'zustand/middleware'
import type { MineralRecord } from '../types/mineral'

export const PERSIST_KEY = 'mineralverse-v1'
export const PERSIST_VERSION = 1

export type RecordCategory =
  | 'valid'
  | 'legacy'
  | 'unsupported-version'
  | 'malformed'
  | 'recoverable'

export interface RecordCheck {
  category: RecordCategory
  record: MineralRecord | null
  problems: string[]
}

export interface QuarantineEntry {
  raw: unknown
  code: string
  reason: string
  recordId: string | null
  index: number | null
}

export interface PersistenceDiagnostic {
  code: string
  severity: 'info' | 'warning' | 'danger'
  message: string
}

export interface GuardedState {
  display: unknown
  activeId: unknown
  compareSlots: (string | null)[] | null
  imported: MineralRecord[]
  quarantine: QuarantineEntry[]
  diagnostics: PersistenceDiagnostic[]
}

export interface RawStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const PROVENANCE_KINDS = [
  'experimental',
  'literature',
  'calculated',
  'illustrative',
  'encyclopedic',
  'unknown',
]

const CRYSTAL_SYSTEMS = [
  'triclinic',
  'monoclinic',
  'orthorhombic',
  'tetragonal',
  'trigonal',
  'hexagonal',
  'cubic',
]

const RECORD_KEYS = [
  'schemaVersion',
  'id',
  'name',
  'formula',
  'accent',
  'bundled',
  'structure',
  'properties',
  'raman',
  'geology',
  'sources',
]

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
]

const OPTIONAL_PROVENANCE_KEYS = [
  'referenceId',
  'detail',
  'accessed',
  'fileName',
  'sha256',
  'sourceUrl',
  'sourceId',
  'retrieved',
  'imported',
  'license',
]

const LATTICE_KEYS = ['a', 'b', 'c', 'alpha', 'beta', 'gamma']

let frozen = false
let pending: PersistenceDiagnostic[] = []

export function beginRehydration(): void {
  frozen = false
  pending = []
}

export function persistenceFrozen(): boolean {
  return frozen
}

function note(code: string, severity: PersistenceDiagnostic['severity'], message: string): void {
  pending.push({ code, severity, message })
}

// An unreadable envelope is left byte-for-byte alone: this build stops writing to
// the key for the rest of the session rather than replacing data it cannot parse.
function freeze(code: string, message: string): void {
  frozen = true
  note(code, 'danger', message)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNullableNumber(value: unknown): boolean {
  return value === null || isFiniteNumber(value)
}

function isNullableString(value: unknown): boolean {
  return value === null || isString(value)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString)
}

function isNonEmptyArray(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length > 0
}

function field(
  problems: string[],
  obj: Record<string, unknown>,
  key: string,
  path: string,
  test: (value: unknown) => boolean,
  expected: string,
): void {
  const name = path ? `${path}.${key}` : key
  if (!(key in obj)) problems.push(`${name} is missing`)
  else if (!test(obj[key])) problems.push(`${name} must be ${expected}`)
}

function checkFract(value: unknown, path: string, problems: string[]): void {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(isFiniteNumber)) {
    problems.push(`${path} must be an array of three finite numbers`)
  }
}

function checkProvenance(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(
    problems,
    value,
    'kind',
    path,
    (v) => isString(v) && PROVENANCE_KINDS.includes(v),
    `one of ${PROVENANCE_KINDS.join(', ')}`,
  )
  field(problems, value, 'source', path, isString, 'a string')
  for (const key of OPTIONAL_PROVENANCE_KEYS) {
    if (value[key] !== undefined && !isString(value[key])) {
      problems.push(`${path}.${key} must be a string`)
    }
  }
}

function checkLattice(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  for (const key of LATTICE_KEYS) {
    field(problems, value, key, path, isFiniteNumber, 'a finite number')
  }
}

function checkSite(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'label', path, isString, 'a string')
  field(problems, value, 'element', path, isString, 'a string')
  checkFract(value.fract, `${path}.fract`, problems)
  field(problems, value, 'occupancy', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'multiplicity', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'wyckoff', path, isNullableString, 'a string or null')
  field(
    problems,
    value,
    'uij',
    path,
    (v) => v === null || (Array.isArray(v) && v.length === 6 && v.every(isFiniteNumber)),
    'an array of six finite numbers or null',
  )
}

function checkAtom(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'id', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'element', path, isString, 'a string')
  field(problems, value, 'label', path, isString, 'a string')
  checkFract(value.fract, `${path}.fract`, problems)
  field(problems, value, 'siteIndex', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'occupancy', path, isFiniteNumber, 'a finite number')
}

function checkValidation(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  for (const key of ['errors', 'warnings', 'info']) {
    field(problems, value, key, path, isStringArray, 'an array of strings')
  }
}

function checkStructure(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  checkLattice(value.lattice, `${path}.lattice`, problems)
  field(problems, value, 'volume', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'z', path, isNullableNumber, 'a finite number or null')
  field(problems, value, 'spaceGroupName', path, isString, 'a string')
  field(problems, value, 'spaceGroupNumber', path, isNullableNumber, 'a finite number or null')
  field(
    problems,
    value,
    'crystalSystem',
    path,
    (v) => isString(v) && CRYSTAL_SYSTEMS.includes(v),
    `one of ${CRYSTAL_SYSTEMS.join(', ')}`,
  )
  field(
    problems,
    value,
    'symmetryOperations',
    path,
    (v) => isNonEmptyArray(v) && isStringArray(v),
    'a non-empty array of strings',
  )
  field(problems, value, 'sites', path, isNonEmptyArray, 'a non-empty array')
  if (Array.isArray(value.sites)) {
    value.sites.forEach((site, i) => checkSite(site, `${path}.sites[${i}]`, problems))
  }
  field(problems, value, 'atoms', path, isNonEmptyArray, 'a non-empty array')
  if (Array.isArray(value.atoms)) {
    value.atoms.forEach((atom, i) => checkAtom(atom, `${path}.atoms[${i}]`, problems))
  }
  field(problems, value, 'densityDiffraction', path, isNullableNumber, 'a finite number or null')
  field(problems, value, 'densityMeasured', path, isNullableNumber, 'a finite number or null')
  field(problems, value, 'conditions', path, isNullableString, 'a string or null')
  checkProvenance(value.provenance, `${path}.provenance`, problems)
  field(problems, value, 'rawCif', path, isString, 'a string')
  checkValidation(value.validation, `${path}.validation`, problems)
}

function checkPropertyValue(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'label', path, isString, 'a string')
  field(problems, value, 'value', path, isString, 'a string')
  checkProvenance(value.provenance, `${path}.provenance`, problems)
  if (value.note !== undefined && !isString(value.note)) problems.push(`${path}.note must be a string`)
}

function checkProperties(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  for (const key of PROPERTY_KEYS) {
    checkPropertyValue(value[key], `${path}.${key}`, problems)
  }
  field(problems, value, 'optical', path, Array.isArray, 'an array')
  if (Array.isArray(value.optical)) {
    value.optical.forEach((p, i) => checkPropertyValue(p, `${path}.optical[${i}]`, problems))
  }
  field(problems, value, 'oxidationStates', path, Array.isArray, 'an array')
  if (Array.isArray(value.oxidationStates)) {
    value.oxidationStates.forEach((entry, i) => {
      const at = `${path}.oxidationStates[${i}]`
      if (!isObject(entry)) {
        problems.push(`${at} must be an object`)
        return
      }
      field(problems, entry, 'element', at, isString, 'a string')
      field(problems, entry, 'state', at, isString, 'a string')
    })
  }
  if (!isObject(value.bonding)) {
    problems.push(`${path}.bonding must be an object`)
    return
  }
  field(problems, value.bonding, 'text', `${path}.bonding`, isString, 'a string')
  checkProvenance(value.bonding.provenance, `${path}.bonding.provenance`, problems)
}

function checkPeak(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'position', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'symmetry', path, isNullableString, 'a string or null')
  field(problems, value, 'mode', path, isNullableString, 'a string or null')
  field(problems, value, 'weak', path, (v) => typeof v === 'boolean', 'a boolean')
  field(problems, value, 'relIntensity', path, isFiniteNumber, 'a finite number')
  field(problems, value, 'fwhm', path, isFiniteNumber, 'a finite number')
}

function checkRaman(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'peaks', path, isNonEmptyArray, 'a non-empty array')
  if (Array.isArray(value.peaks)) {
    value.peaks.forEach((peak, i) => checkPeak(peak, `${path}.peaks[${i}]`, problems))
  }
  field(problems, value, 'excitationNm', path, isNullableNumber, 'a finite number or null')
  for (const key of ['positionsProvenance', 'symmetryProvenance', 'shapeProvenance']) {
    checkProvenance(value[key], `${path}.${key}`, problems)
  }
  field(problems, value, 'note', path, isString, 'a string')
}

function checkNamedEntries(
  value: unknown,
  path: string,
  keys: string[],
  problems: string[],
): void {
  if (!Array.isArray(value)) return
  value.forEach((entry, i) => {
    const at = `${path}[${i}]`
    if (!isObject(entry)) {
      problems.push(`${at} must be an object`)
      return
    }
    for (const key of keys) field(problems, entry, key, at, isString, 'a string')
  })
}

function checkGeology(value: unknown, path: string, problems: string[]): void {
  if (!isObject(value)) {
    problems.push(`${path} must be an object`)
    return
  }
  field(problems, value, 'occurrence', path, Array.isArray, 'an array')
  checkNamedEntries(value.occurrence, `${path}.occurrence`, ['title', 'text'], problems)
  field(problems, value, 'formation', path, isString, 'a string')
  checkPropertyValue(value.stabilityNote, `${path}.stabilityNote`, problems)
  field(problems, value, 'polymorphs', path, Array.isArray, 'an array')
  checkNamedEntries(value.polymorphs, `${path}.polymorphs`, ['name', 'formula', 'stability'], problems)
  field(problems, value, 'varieties', path, Array.isArray, 'an array')
  checkNamedEntries(value.varieties, `${path}.varieties`, ['name', 'color', 'cause'], problems)
  field(problems, value, 'uses', path, isStringArray, 'an array of strings')
  field(problems, value, 'localities', path, Array.isArray, 'an array')
  checkNamedEntries(value.localities, `${path}.localities`, ['name', 'note'], problems)
  checkProvenance(value.provenance, `${path}.provenance`, problems)
}

// The guard enforces the TypeScript model's required fields and the closed
// enumerations the UI dereferences. It deliberately does not enforce the exchange
// schema's scientific ranges or string patterns, and never coerces a value: a
// record is either accepted exactly as stored or set aside exactly as stored.
export function classifyRecord(raw: unknown): RecordCheck {
  if (!isObject(raw)) {
    return { category: 'malformed', record: null, problems: ['record must be an object'] }
  }
  if ('schemaVersion' in raw && raw.schemaVersion !== '1.0.0') {
    return {
      category: 'unsupported-version',
      record: null,
      problems: [
        `schemaVersion ${JSON.stringify(raw.schemaVersion)} is not supported; this build reads "1.0.0"`,
      ],
    }
  }

  const problems: string[] = []
  field(problems, raw, 'id', '', isNonEmptyString, 'a non-empty string')
  field(problems, raw, 'name', '', isNonEmptyString, 'a non-empty string')
  field(problems, raw, 'formula', '', isNonEmptyString, 'a non-empty string')
  field(problems, raw, 'accent', '', isNonEmptyString, 'a non-empty string')
  field(problems, raw, 'bundled', '', (v) => typeof v === 'boolean', 'a boolean')
  checkStructure(raw.structure, 'structure', problems)
  field(problems, raw, 'sources', '', isStringArray, 'an array of strings')

  const blocks: [string, (value: unknown, path: string, problems: string[]) => void][] = [
    ['properties', checkProperties],
    ['raman', checkRaman],
    ['geology', checkGeology],
  ]
  for (const [key, check] of blocks) {
    if (!(key in raw)) problems.push(`${key} is missing`)
    else if (raw[key] !== null) check(raw[key], key, problems)
  }

  if (problems.length > 0) return { category: 'malformed', record: null, problems }

  const record = raw as unknown as MineralRecord
  const unknownKeys = Object.keys(raw).filter((key) => !RECORD_KEYS.includes(key))
  if (unknownKeys.length > 0) {
    return {
      category: 'recoverable',
      record,
      problems: [`unrecognized field(s) preserved unchanged: ${unknownKeys.join(', ')}`],
    }
  }
  if (!('schemaVersion' in raw)) return { category: 'legacy', record, problems: [] }
  return { category: 'valid', record, problems: [] }
}

function quarantineValue(
  result: GuardedState,
  raw: unknown,
  code: string,
  reason: string,
  severity: PersistenceDiagnostic['severity'],
  recordId: string | null = null,
  index: number | null = null,
): void {
  result.quarantine.push({ raw, code, reason, recordId, index })
  note(
    code,
    severity,
    `${reason} The original value is kept unchanged in the quarantine list of "${PERSIST_KEY}"; nothing was deleted.`,
  )
}

function inspectState(raw: unknown, bundledIds: readonly string[]): GuardedState {
  const result: GuardedState = {
    display: undefined,
    activeId: undefined,
    compareSlots: null,
    imported: [],
    quarantine: [],
    diagnostics: [],
  }
  if (raw === undefined || raw === null) return result
  if (!isObject(raw)) {
    freeze(
      'state-shape',
      `The persisted state in "${PERSIST_KEY}" is not an object, so no record could be read. The stored payload has been left untouched and this session will not write to "${PERSIST_KEY}".`,
    )
    result.quarantine.push({
      raw,
      code: 'state-shape',
      reason: 'persisted state is not an object',
      recordId: null,
      index: null,
    })
    return result
  }

  if (raw.display !== undefined) {
    if (isObject(raw.display)) result.display = raw.display
    else
      quarantineValue(
        result,
        raw.display,
        'display-shape',
        'The stored display settings are not an object, so the defaults are used.',
        'warning',
      )
  }
  if (raw.activeId !== undefined) {
    if (isString(raw.activeId)) result.activeId = raw.activeId
    else
      quarantineValue(
        result,
        raw.activeId,
        'active-id-shape',
        'The stored active mineral id is not a string, so the bundled record is shown.',
        'warning',
      )
  }
  if (raw.compareSlots !== undefined) {
    if (Array.isArray(raw.compareSlots)) result.compareSlots = raw.compareSlots as (string | null)[]
    else
      quarantineValue(
        result,
        raw.compareSlots,
        'compare-slots-shape',
        'The stored compare slots are not an array, so the default slots are used.',
        'warning',
      )
  }
  if (raw.quarantine !== undefined) {
    if (Array.isArray(raw.quarantine)) result.quarantine.push(...(raw.quarantine as QuarantineEntry[]))
    else
      quarantineValue(
        result,
        raw.quarantine,
        'quarantine-shape',
        'The stored quarantine list is not an array.',
        'danger',
      )
  }

  if (raw.imported === undefined) return result
  if (!Array.isArray(raw.imported)) {
    quarantineValue(
      result,
      raw.imported,
      'imported-shape',
      'The stored imported record list is not an array, so no imported record could be read.',
      'danger',
    )
    return result
  }

  raw.imported.forEach((entry, index) => {
    const check = classifyRecord(entry)
    const recordId = isObject(entry) && isString(entry.id) ? entry.id : null
    const label = recordId ?? `at position ${index}`
    if (check.record === null) {
      const code =
        check.category === 'unsupported-version' ? 'record-unsupported-version' : 'record-malformed'
      const reason = check.problems.join('; ')
      result.quarantine.push({ raw: entry, code, reason, recordId, index })
      note(
        code,
        'danger',
        `Record ${label} could not be read safely and was set aside, unchanged, in the quarantine list of "${PERSIST_KEY}": ${reason}`,
      )
      return
    }
    // partialize drops bundled records, so accepting one here would lose it on
    // the next save; every bundled id is filtered out of the mineral list likewise.
    if (check.record.bundled) {
      const reason = 'an imported record claims bundled=true, which would drop it from the next save'
      result.quarantine.push({ raw: entry, code: 'record-bundled-flag', reason, recordId, index })
      note(
        'record-bundled-flag',
        'danger',
        `Record ${label} was set aside, unchanged, in the quarantine list of "${PERSIST_KEY}": ${reason}.`,
      )
      return
    }
    if (bundledIds.includes(check.record.id)) {
      const reason = `its id duplicates the bundled record "${check.record.id}"`
      result.quarantine.push({
        raw: entry,
        code: 'record-duplicate-bundled-id',
        reason,
        recordId,
        index,
      })
      note(
        'record-duplicate-bundled-id',
        'warning',
        `Record ${label} was set aside, unchanged, in the quarantine list of "${PERSIST_KEY}": ${reason}.`,
      )
      return
    }
    result.imported.push(check.record)
    if (check.category === 'recoverable') {
      note(
        'record-unknown-fields',
        'warning',
        `Record ${label} was kept unchanged, but ${check.problems.join('; ')}.`,
      )
    }
  })
  return result
}

export function guardPersistedState(raw: unknown, bundledIds: readonly string[]): GuardedState {
  const result = inspectState(raw, bundledIds)
  result.diagnostics = pending
  pending = []
  return result
}

// Legacy envelopes are carried across verbatim: the version marker is stamped by
// the next save, and no record field is added, removed or rewritten here.
export function migratePersisted(state: unknown, fromVersion: number): unknown {
  if (fromVersion < PERSIST_VERSION) {
    note(
      'envelope-legacy',
      'info',
      `Persisted data used envelope version ${fromVersion} and is now read as version ${PERSIST_VERSION}. No record was altered.`,
    )
  }
  return state
}

export function createGuardedStorage<S>(
  key: string,
  getStorage: () => RawStorage,
  onWriteFailure?: (diagnostic: PersistenceDiagnostic) => void,
): PersistStorage<S> | undefined {
  let storage: RawStorage
  try {
    storage = getStorage()
  } catch {
    return undefined
  }
  let writeFailed = false
  return {
    getItem(name) {
      const text = storage.getItem(name)
      if (text === null) return null
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        freeze(
          'envelope-unparseable',
          `The data stored in "${key}" is not valid JSON and could not be read. It has been left exactly as it was, and this session will not write to "${key}".`,
        )
        return null
      }
      if (!isObject(parsed) || !('state' in parsed)) {
        freeze(
          'envelope-shape',
          `The data stored in "${key}" is not a persistence envelope with a "state" field. It has been left untouched, and this session will not write to "${key}".`,
        )
        return null
      }
      const version = parsed.version
      if (version !== undefined && typeof version !== 'number') {
        freeze(
          'envelope-version-type',
          `The version marker in "${key}" is not a number, so the payload cannot be interpreted safely. It has been left untouched, and this session will not write to "${key}".`,
        )
        return null
      }
      if (typeof version === 'number' && version > PERSIST_VERSION) {
        freeze(
          'envelope-version-unsupported',
          `The data in "${key}" was written by a newer version (${version}) than this build understands (${PERSIST_VERSION}). It has been left untouched: nothing was imported, migrated or overwritten.`,
        )
        return null
      }
      return parsed as StorageValue<S>
    },
    setItem(name, value) {
      if (frozen) return
      try {
        storage.setItem(name, JSON.stringify(value))
        writeFailed = false
      } catch (error) {
        // Writes keep being attempted so recovery needs no reload; only the
        // notification is deduplicated. A rejected write never reaches the key,
        // so the last successfully saved payload survives untouched.
        if (writeFailed) return
        writeFailed = true
        const reason =
          error instanceof Error
            ? error.message
              ? `${error.name}: ${error.message}`
              : error.name
            : String(error)
        onWriteFailure?.({
          code: 'storage-write-failed',
          severity: 'danger',
          message:
            `Changes could not be saved to browser storage (${reason}). ` +
            'Your previously saved data is unchanged, but this session may contain unsaved changes. ' +
            'Export a library backup before closing or reloading.',
        })
      }
    },
    removeItem() {
      // The legacy key is never deleted by this build.
    },
  }
}