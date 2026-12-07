import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildBerylRecord, buildCalciteRecord, buildForsteriteRecord, buildGypsumRecord, buildHaliteRecord, buildPyriteRecord, buildQuartzRecord, buildRutileRecord } from '../data/library'
import type { MineralRecord } from '../types/mineral'

const KEY = 'mineralverse-v1'
const quartz = buildQuartzRecord()

type Loose = Record<string, any>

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

function importedRecord(id = 'imported-test'): MineralRecord {
  const r = structuredClone(quartz)
  r.id = id
  r.bundled = false
  r.properties = null
  r.raman = null
  r.geology = null
  r.sources = []
  return r
}

function looseRecord(id = 'imported-test'): Loose {
  return importedRecord(id) as unknown as Loose
}

function legacyPayload(state: unknown): string {
  return JSON.stringify({ state })
}

function versionedPayload(state: unknown, version: unknown): string {
  return JSON.stringify({ state, version })
}

async function load(payload: string | null) {
  vi.resetModules()
  const storage = new FakeStorage()
  if (payload !== null) storage.setItem(KEY, payload)
  vi.stubGlobal('window', { localStorage: storage })
  const store = await import('./store')
  const guard = await import('./persistGuard')
  await Promise.resolve()
  return { ...store, storage, guard }
}

function ids(minerals: MineralRecord[]): string[] {
  return minerals.map((m) => m.id)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('store rehydration — no stored payload', () => {
  it('starts with all nine bundled records and no imports', async () => {
    const { useStore } = await load(null)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().activeId).toBe('quartz-alpha')
    expect(useStore.getState().toasts).toEqual([])
    expect(useStore.getState().quarantine).toEqual([])
  })

  it('does not create the localStorage key before the user changes anything', async () => {
    const { storage } = await load(null)
    expect(storage.map.size).toBe(0)
  })

  it('uses the untouched display defaults', async () => {
    const { useStore, DEFAULT_DISPLAY } = await load(null)
    expect(useStore.getState().display).toEqual(DEFAULT_DISPLAY)
  })

  it('keeps complete surfaces on and polyhedra off by default', async () => {
    const { useStore, DEFAULT_DISPLAY } = await load(null)
    expect(DEFAULT_DISPLAY.completeSurface).toBe(true)
    expect(DEFAULT_DISPLAY.showPolyhedra).toBe(false)
    expect(useStore.getState().display.supercell).toEqual([2, 2, 2])
  })
})

describe('store rehydration — valid legacy payload', () => {
  it('keeps imported records alongside all nine bundled minerals', async () => {
    const record = importedRecord()
    const { useStore } = await load(legacyPayload({ imported: [record], activeId: record.id }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'imported-test'])
    expect(useStore.getState().activeId).toBe('imported-test')
  })

  it('leaves the stored payload byte-identical during hydration', async () => {
    const payload = legacyPayload({ imported: [importedRecord()] })
    const { storage } = await load(payload)
    expect(storage.getItem(KEY)).toBe(payload)
    expect(storage.writes).toBe(1)
  })

  it('merges display over the defaults exactly as before', async () => {
    const { useStore, DEFAULT_DISPLAY } = await load(
      legacyPayload({ display: { bloom: false, atomScale: 0.9 } }),
    )
    expect(useStore.getState().display).toEqual({
      ...DEFAULT_DISPLAY,
      bloom: false,
      atomScale: 0.9,
    })
  })

  it('preserves an unknown display setting instead of stripping it', async () => {
    const { useStore } = await load(legacyPayload({ display: { futureSetting: 7 } }))
    expect((useStore.getState().display as Loose).futureSetting).toBe(7)
  })

  it('keeps quartz at index 0 even when the imported record is active', async () => {
    const record = importedRecord()
    const { useStore } = await load(legacyPayload({ imported: [record], activeId: record.id }))
    const state = useStore.getState()
    expect(state.minerals[0].id).toBe('quartz-alpha')
    expect(state.minerals[0].bundled).toBe(true)
    expect(state.minerals.find((m) => m.id === state.activeId)!.id).toBe(record.id)
  })

  it('resolves compare slots against the rehydrated minerals', async () => {
    const record = importedRecord()
    const { useStore } = await load(
      legacyPayload({
        imported: [record],
        compareSlots: ['imported-test', 'quartz-alpha', 'gone'],
      }),
    )
    expect(useStore.getState().compareSlots).toEqual(['imported-test', 'quartz-alpha', null])
  })

  it('falls back to the default slots when compareSlots is absent', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord()] }))
    expect(useStore.getState().compareSlots).toEqual(['quartz-alpha', null, null])
  })

  it('falls back to quartz when activeId names a record that is not present', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'does-not-exist' }))
    expect(useStore.getState().activeId).toBe('quartz-alpha')
  })

  it('raises no diagnostic for a clean payload', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord()] }))
    expect(useStore.getState().toasts).toEqual([])
    expect(useStore.getState().quarantine).toEqual([])
  })

  it('does not stamp schemaVersion onto a legacy record', async () => {
    const record = looseRecord()
    delete record.schemaVersion
    const { useStore } = await load(legacyPayload({ imported: [record] }))
    const loaded = useStore.getState().minerals.find((m) => m.id === 'imported-test') as unknown as Loose
    expect('schemaVersion' in loaded).toBe(false)
  })
})

describe('store rehydration — envelope versioning', () => {
  it('stamps version 1 on the next save without losing imported records', async () => {
    const record = importedRecord()
    const { useStore, storage } = await load(legacyPayload({ imported: [record] }))
    useStore.getState().setDisplay({ bloom: false })
    const written = JSON.parse(storage.getItem(KEY)!)
    expect(written.version).toBe(1)
    expect(written.state.imported).toEqual([record])
    expect([...storage.map.keys()]).toEqual([KEY])
  })

  it('migrates a numeric version 0 envelope immediately and preserves imported', async () => {
    const record = importedRecord()
    const { storage } = await load(versionedPayload({ imported: [record] }, 0))
    const written = JSON.parse(storage.getItem(KEY)!)
    expect(written.version).toBe(1)
    expect(written.state.imported).toEqual([record])
  })

  it('treats a version 1 envelope as current and leaves it alone during hydration', async () => {
    const payload = versionedPayload({ imported: [importedRecord()] }, 1)
    const { useStore, storage } = await load(payload)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'imported-test'])
    expect(storage.getItem(KEY)).toBe(payload)
  })

  it('keeps working after a save/reload round trip', async () => {
    const record = importedRecord()
    const first = await load(legacyPayload({ imported: [record], activeId: record.id }))
    first.useStore.getState().setDisplay({ bloom: false })
    const second = await load(first.storage.getItem(KEY))
    expect(ids(second.useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'imported-test'])
    expect(second.useStore.getState().activeId).toBe('imported-test')
    expect(second.useStore.getState().display.bloom).toBe(false)
    expect(second.useStore.getState().toasts).toEqual([])
  })
})

describe('store rehydration — unsafe envelopes are preserved, not overwritten', () => {
  it('degrades to the bundled records only when the stored JSON is unparseable', async () => {
    const corrupt = '{"state":{"imported":[{broken'
    const { useStore, storage } = await load(corrupt)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(storage.getItem(KEY)).toBe(corrupt)
    expect(useStore.getState().toasts.some((t) => t.kind === 'danger')).toBe(true)
  })

  it('never overwrites an unparseable payload, even after the user changes settings', async () => {
    const corrupt = '{"state":'
    const { useStore, storage, guard } = await load(corrupt)
    useStore.getState().setDisplay({ bloom: false })
    useStore.getState().setPage('compare')
    expect(guard.persistenceFrozen()).toBe(true)
    expect(storage.getItem(KEY)).toBe(corrupt)
  })

  it('preserves an envelope written by a newer version', async () => {
    const payload = versionedPayload({ imported: [importedRecord()] }, 2)
    const { useStore, storage } = await load(payload)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    useStore.getState().setDisplay({ bloom: false })
    expect(storage.getItem(KEY)).toBe(payload)
    expect(useStore.getState().toasts.some((t) => t.kind === 'danger')).toBe(true)
  })

  it('names both versions in the unsupported-envelope diagnostic', async () => {
    const { useStore } = await load(versionedPayload({ imported: [] }, 7))
    const message = useStore.getState().toasts.map((t) => t.message).join(' ')
    expect(message).toContain('7')
    expect(message).toContain('1')
    expect(message).toContain(KEY)
  })

  it.each([['"a string"'], ['42'], ['[]'], ['true']])('preserves a non-object envelope (%s)', async (text) => {
    const { useStore, storage } = await load(text)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    useStore.getState().setDisplay({ bloom: false })
    expect(storage.getItem(KEY)).toBe(text)
  })

  it('preserves an envelope with no state property', async () => {
    const payload = JSON.stringify({ version: 1 })
    const { useStore, storage } = await load(payload)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    useStore.getState().setDisplay({ bloom: false })
    expect(storage.getItem(KEY)).toBe(payload)
  })

  it('preserves an envelope whose version is not a number', async () => {
    const payload = versionedPayload({ imported: [importedRecord()] }, '1')
    const { useStore, storage } = await load(payload)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    useStore.getState().setDisplay({ bloom: false })
    expect(storage.getItem(KEY)).toBe(payload)
  })

  it('never deletes the legacy key through clearStorage', async () => {
    const payload = legacyPayload({ imported: [importedRecord()] })
    const { useStore, storage } = await load(payload)
    useStore.persist.clearStorage()
    expect(storage.removes).toBe(0)
    expect(storage.getItem(KEY)).toBe(payload)
  })

  it('never deletes an unparseable legacy key through clearStorage', async () => {
    const { useStore, storage } = await load('corrupt')
    useStore.persist.clearStorage()
    expect(storage.getItem(KEY)).toBe('corrupt')
  })
})

describe('store rehydration — unsafe records are quarantined, not silently dropped', () => {
  it('quarantines a record with no structure and keeps quartz at index 0', async () => {
    const bad = looseRecord()
    delete bad.structure
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine).toHaveLength(1)
    expect(useStore.getState().quarantine[0].raw).toEqual(bad)
    expect(useStore.getState().toasts.some((t) => t.kind === 'danger')).toBe(true)
  })

  it('quarantines an unrecognized provenance.kind before it can reach ProvenanceBadge', async () => {
    const bad = looseRecord()
    bad.structure.provenance.kind = 'theoretical'
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].raw).toEqual(bad)
  })

  it('quarantines a record whose schemaVersion is unsupported', async () => {
    const bad = looseRecord()
    bad.schemaVersion = '2.0.0'
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].code).toBe('record-unsupported-version')
  })

  it('rejects a partially filled properties block wholesale', async () => {
    const bad = looseRecord()
    bad.properties = { hardness: { label: 'Hardness', value: '7', provenance: { kind: 'literature', source: 'x' } } }
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].raw).toEqual(bad)
  })

  it('quarantines an imported record flagged as bundled, which would otherwise vanish on save', async () => {
    const bad = importedRecord()
    bad.bundled = true
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].code).toBe('record-bundled-flag')
  })

  it('quarantines an imported record that collides with a bundled id', async () => {
    const bad = importedRecord('quartz-alpha')
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    expect(useStore.getState().minerals).toHaveLength(9)
    expect(useStore.getState().quarantine[0].code).toBe('record-duplicate-bundled-id')
  })

  it('keeps the good records when one record in the same payload is corrupt', async () => {
    const good = importedRecord('good')
    const bad = looseRecord('bad')
    delete bad.structure
    const { useStore } = await load(legacyPayload({ imported: [good, bad] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'good'])
    expect(useStore.getState().quarantine).toHaveLength(1)
    expect(useStore.getState().quarantine[0].recordId).toBe('bad')
  })

  it('survives a compareSlots value that is not an array', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: 'quartz-alpha' }))
    expect(useStore.getState().compareSlots).toEqual(['quartz-alpha', null, null])
    expect(useStore.getState().quarantine[0].code).toBe('compare-slots-shape')
  })

  it('survives an imported value that is not an array', async () => {
    const { useStore } = await load(legacyPayload({ imported: { 0: 'x' } }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].code).toBe('imported-shape')
  })

  it('lets the user dismiss a persistence diagnostic', async () => {
    const bad = looseRecord()
    delete bad.structure
    const { useStore } = await load(legacyPayload({ imported: [bad] }))
    const toast = useStore.getState().toasts[0]
    useStore.getState().dismissToast(toast.id)
    expect(useStore.getState().toasts).toEqual([])
  })
})

describe('store rehydration — unknown fields and scientific values survive', () => {
  it('accepts a record with unknown fields and warns about them', async () => {
    const record = looseRecord()
    record.quantities = { latticeA: { status: 'present', value: 4.913, literal: '4.913(2)' } }
    const { useStore } = await load(legacyPayload({ imported: [record] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'imported-test'])
    expect(useStore.getState().toasts.some((t) => t.kind === 'warning')).toBe(true)
    expect(useStore.getState().quarantine).toEqual([])
  })

  it('writes unknown fields back to storage verbatim', async () => {
    const record = looseRecord()
    record.quantities = { latticeA: { status: 'present', value: 4.913, literal: '4.913(2)' } }
    const { useStore, storage } = await load(legacyPayload({ imported: [record] }))
    useStore.getState().setDisplay({ bloom: false })
    const written = JSON.parse(storage.getItem(KEY)!)
    expect(written.state.imported[0].quantities).toEqual(record.quantities)
  })

  it('does not convert missing or null scientific values into zero', async () => {
    const record = looseRecord()
    record.structure.z = null
    record.structure.densityDiffraction = null
    record.structure.densityMeasured = null
    record.structure.conditions = null
    record.structure.sites[0].occupancy = 0.5
    record.structure.atoms[0].occupancy = 0.5
    const { useStore } = await load(legacyPayload({ imported: [record] }))
    const s = useStore.getState().minerals.find((m) => m.id === 'imported-test')!.structure
    expect(s.z).toBeNull()
    expect(s.densityDiffraction).toBeNull()
    expect(s.densityMeasured).toBeNull()
    expect(s.conditions).toBeNull()
    expect(s.sites[0].occupancy).toBe(0.5)
    expect(s.atoms[0].occupancy).toBe(0.5)
  })

  it('preserves lattice constants bit for bit through a save/reload round trip', async () => {
    const record = looseRecord()
    record.structure.lattice.a = 4.913412345678901
    const first = await load(legacyPayload({ imported: [record] }))
    first.useStore.getState().setDisplay({ bloom: false })
    const second = await load(first.storage.getItem(KEY))
    expect(second.useStore.getState().minerals.find((m) => m.id === 'imported-test')!.structure.lattice.a).toBe(4.913412345678901)
  })
})

describe('store rehydration — quarantine is durable and idempotent', () => {
  it('writes quarantined raw records into the same legacy key', async () => {
    const bad = looseRecord()
    delete bad.structure
    const { useStore, storage } = await load(legacyPayload({ imported: [bad] }))
    useStore.getState().setDisplay({ bloom: false })
    const written = JSON.parse(storage.getItem(KEY)!)
    expect(written.state.quarantine).toHaveLength(1)
    expect(written.state.quarantine[0].raw).toEqual(bad)
    expect([...storage.map.keys()]).toEqual([KEY])
  })

  it('does not grow the quarantine or repeat diagnostics on reload', async () => {
    const good = importedRecord('good')
    const bad = looseRecord('bad')
    delete bad.structure
    const first = await load(legacyPayload({ imported: [good, bad] }))
    first.useStore.getState().setDisplay({ bloom: false })
    const second = await load(first.storage.getItem(KEY))
    expect(ids(second.useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'good'])
    expect(second.useStore.getState().quarantine).toHaveLength(1)
    expect(second.useStore.getState().quarantine[0].raw).toEqual(bad)
    expect(second.useStore.getState().toasts).toEqual([])
  })

  it('keeps quarantined records out of the active mineral list on every reload', async () => {
    const bad = looseRecord()
    delete bad.structure
    const first = await load(legacyPayload({ imported: [bad] }))
    first.useStore.getState().setDisplay({ bloom: false })
    const second = await load(first.storage.getItem(KEY))
    second.useStore.getState().setDisplay({ bloom: true })
    const third = await load(second.storage.getItem(KEY))
    expect(ids(third.useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(third.useStore.getState().quarantine).toHaveLength(1)
  })

  it('still persists newly imported records while an older record is quarantined', async () => {
    const bad = looseRecord('bad')
    delete bad.structure
    const { useStore, storage } = await load(legacyPayload({ imported: [bad] }))
    useStore.getState().addMineral(importedRecord('fresh'))
    const written = JSON.parse(storage.getItem(KEY)!)
    expect(written.state.imported.map((r: MineralRecord) => r.id)).toEqual(['fresh'])
    expect(written.state.quarantine).toHaveLength(1)
  })
})

describe('store persistence — rejected writes', () => {
  class RejectingStorage extends FakeStorage {
    failWith: Error | null = null
    setItem(key: string, value: string): void {
      if (this.failWith) throw this.failWith
      super.setItem(key, value)
    }
  }

  function quotaError(): Error {
    const error = new Error("Setting the value of 'mineralverse-v1' exceeded the quota.")
    error.name = 'QuotaExceededError'
    return error
  }

  async function loadWith(storage: FakeStorage) {
    vi.resetModules()
    // pushToast schedules its own dismissal through window.setTimeout.
    vi.stubGlobal('window', { localStorage: storage, setTimeout: vi.fn() })
    const store = await import('./store')
    await Promise.resolve()
    return { ...store, storage }
  }

  // The warning is deferred by a microtask, so let the queue drain before asserting.
  function tick() {
    return new Promise((resolve) => setTimeout(resolve, 0))
  }

  function savedIds(storage: FakeStorage): string[] {
    const written = JSON.parse(storage.getItem(KEY)!)
    return written.state.imported.map((r: MineralRecord) => r.id)
  }

  it('warns through the existing notification system when a write is rejected', async () => {
    const storage = new RejectingStorage()
    storage.setItem(KEY, legacyPayload({ imported: [importedRecord('saved')] }))
    const { useStore } = await loadWith(storage)
    storage.failWith = quotaError()
    useStore.getState().addMineral(importedRecord('unsaved'))
    await tick()
    const toasts = useStore.getState().toasts
    expect(toasts).toHaveLength(1)
    expect(toasts[0].kind).toBe('danger')
    expect(toasts[0].message).toMatch(/could not be saved/i)
    expect(toasts[0].message).toMatch(/unsaved/i)
    expect(toasts[0].message).toMatch(/backup/i)
    expect(toasts[0].message).toContain('QuotaExceededError')
  })

  it('does not throw into the caller and leaves the last saved payload intact', async () => {
    const storage = new RejectingStorage()
    const saved = legacyPayload({ imported: [importedRecord('saved')] })
    storage.setItem(KEY, saved)
    const { useStore } = await loadWith(storage)
    storage.failWith = quotaError()
    expect(() => useStore.getState().addMineral(importedRecord('unsaved'))).not.toThrow()
    await tick()
    expect(storage.getItem(KEY)).toBe(saved)
    expect(storage.removes).toBe(0)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'saved', 'unsaved'])
  })

  it('warns once rather than on every subsequent failed write', async () => {
    const storage = new RejectingStorage()
    const { useStore } = await loadWith(storage)
    storage.failWith = quotaError()
    useStore.getState().addMineral(importedRecord('a'))
    useStore.getState().addMineral(importedRecord('b'))
    useStore.getState().setDisplay({ bloom: false })
    await tick()
    const warnings = useStore.getState().toasts.filter((t) => /could not be saved/i.test(t.message))
    expect(warnings).toHaveLength(1)
  })

  it('persists the whole session again once storage accepts writes', async () => {
    const storage = new RejectingStorage()
    const { useStore } = await loadWith(storage)
    storage.failWith = quotaError()
    useStore.getState().addMineral(importedRecord('pending'))
    await tick()
    expect(storage.getItem(KEY)).toBeNull()

    storage.failWith = null
    useStore.getState().addMineral(importedRecord('kept'))
    await tick()
    expect(savedIds(storage)).toEqual(['pending', 'kept'])
  })

  it('warns again if storage fails a second time after recovering', async () => {
    const storage = new RejectingStorage()
    const { useStore } = await loadWith(storage)
    storage.failWith = quotaError()
    useStore.getState().addMineral(importedRecord('a'))
    await tick()
    storage.failWith = null
    useStore.getState().addMineral(importedRecord('b'))
    await tick()
    storage.failWith = quotaError()
    useStore.getState().addMineral(importedRecord('c'))
    await tick()
    const warnings = useStore.getState().toasts.filter((t) => /could not be saved/i.test(t.message))
    expect(warnings).toHaveLength(2)
    expect(savedIds(storage)).toEqual(['a', 'b'])
  })

  it('warns when the rejected write happens during synchronous hydration', async () => {
    const storage = new RejectingStorage()
    const legacy = versionedPayload({ imported: [importedRecord('saved')] }, 0)
    storage.setItem(KEY, legacy)
    // A version-0 envelope makes zustand write back synchronously inside create(),
    // before useStore is assigned.
    storage.failWith = quotaError()
    const { useStore } = await loadWith(storage)
    await tick()
    expect(storage.getItem(KEY)).toBe(legacy)
    const warnings = useStore.getState().toasts.filter((t) => /could not be saved/i.test(t.message))
    expect(warnings).toHaveLength(1)
    expect(warnings[0].kind).toBe('danger')
  })

  it('keeps normal persistence unchanged when storage never fails', async () => {
    const storage = new RejectingStorage()
    const { useStore } = await loadWith(storage)
    useStore.getState().addMineral(importedRecord('fine'))
    await tick()
    expect(savedIds(storage)).toEqual(['fine'])
    expect(useStore.getState().toasts).toEqual([])
  })
})

describe('store rehydration — nine bundled minerals', () => {
  it('seeds quartz, halite, calcite, beryl, rutile, gypsum, pyrite and forsterite, with quartz still first and active', async () => {
    const { useStore } = await load(null)
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().activeId).toBe('quartz-alpha')
    expect(useStore.getState().compareSlots).toEqual(['quartz-alpha', null, null])
  })

  it('seeds the halite record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const halite = useStore.getState().minerals.find((m) => m.id === 'halite')!
    expect(halite).toStrictEqual(buildHaliteRecord())
  })

  it('seeds the calcite record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const calcite = useStore.getState().minerals.find((m) => m.id === 'calcite')!
    expect(calcite).toStrictEqual(buildCalciteRecord())
  })

  it('seeds the beryl record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const beryl = useStore.getState().minerals.find((m) => m.id === 'beryl')!
    expect(beryl).toStrictEqual(buildBerylRecord())
  })

  it('seeds the rutile record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const rutile = useStore.getState().minerals.find((m) => m.id === 'rutile')!
    expect(rutile).toStrictEqual(buildRutileRecord())
  })

  it('seeds the gypsum record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const gypsum = useStore.getState().minerals.find((m) => m.id === 'gypsum')!
    expect(gypsum).toStrictEqual(buildGypsumRecord())
  })

  it('seeds the pyrite record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const pyrite = useStore.getState().minerals.find((m) => m.id === 'pyrite')!
    expect(pyrite).toStrictEqual(buildPyriteRecord())
  })

  it('seeds the forsterite record exactly as the builder produces it', async () => {
    const { useStore } = await load(null)
    const forsterite = useStore.getState().minerals.find((m) => m.id === 'forsterite')!
    expect(forsterite).toStrictEqual(buildForsteriteRecord())
  })

  it('excludes all nine bundled records from the persisted payload', async () => {
    const { useStore, storage } = await load(null)
    useStore.getState().addMineral(importedRecord('mine'))
    await Promise.resolve()
    await Promise.resolve()
    const written = JSON.parse(storage.getItem(KEY)!) as { state: { imported: Loose[] } }
    expect(written.state.imported.map((r) => r.id)).toEqual(['mine'])
  })

  it('rebuilds all nine bundled records ahead of the imported ones', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord()] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular', 'imported-test'])
  })

  it('quarantines an imported record whose id collides with halite', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('halite')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('halite')
  })

  it('quarantines an imported record whose id collides with calcite', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('calcite')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('calcite')
  })

  it('quarantines an imported record whose id collides with rutile', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('rutile')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('rutile')
  })

  it('quarantines an imported record whose id collides with gypsum', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('gypsum')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('gypsum')
  })

  it('quarantines an imported record whose id collides with pyrite', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('pyrite')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('pyrite')
  })

  it('quarantines an imported record whose id collides with forsterite', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('forsterite')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    const q = useStore.getState().quarantine
    expect(q).toHaveLength(1)
    expect(q[0].code).toBe('record-duplicate-bundled-id')
    expect(q[0].recordId).toBe('forsterite')
  })

  it('still quarantines an imported record whose id collides with quartz', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord('quartz-alpha')] }))
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
    expect(useStore.getState().quarantine[0].code).toBe('record-duplicate-bundled-id')
  })

  it('keeps a stored halite activeId now that halite is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'halite' }))
    expect(useStore.getState().activeId).toBe('halite')
  })

  it('keeps a stored calcite activeId now that calcite is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'calcite' }))
    expect(useStore.getState().activeId).toBe('calcite')
  })

  it('keeps a stored halite compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['halite', 'quartz-alpha', null] }))
    expect(useStore.getState().compareSlots).toEqual(['halite', 'quartz-alpha', null])
  })

  it('keeps a stored calcite compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['calcite', 'halite', null] }))
    expect(useStore.getState().compareSlots).toEqual(['calcite', 'halite', null])
  })

  it('keeps a stored rutile activeId now that rutile is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'rutile' }))
    expect(useStore.getState().activeId).toBe('rutile')
  })

  it('keeps a stored rutile compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['rutile', 'beryl', null] }))
    expect(useStore.getState().compareSlots).toEqual(['rutile', 'beryl', null])
  })

  it('keeps a stored gypsum activeId now that gypsum is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'gypsum' }))
    expect(useStore.getState().activeId).toBe('gypsum')
  })

  it('keeps a stored gypsum compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['gypsum', 'rutile', null] }))
    expect(useStore.getState().compareSlots).toEqual(['gypsum', 'rutile', null])
  })

  it('keeps a stored pyrite activeId now that pyrite is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'pyrite' }))
    expect(useStore.getState().activeId).toBe('pyrite')
  })

  it('keeps a stored pyrite compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['pyrite', 'gypsum', null] }))
    expect(useStore.getState().compareSlots).toEqual(['pyrite', 'gypsum', null])
  })

  it('keeps a stored forsterite activeId now that forsterite is a real record', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'forsterite' }))
    expect(useStore.getState().activeId).toBe('forsterite')
  })

  it('keeps a stored forsterite compare slot', async () => {
    const { useStore } = await load(legacyPayload({ compareSlots: ['forsterite', 'pyrite', null] }))
    expect(useStore.getState().compareSlots).toEqual(['forsterite', 'pyrite', null])
  })

  it('still falls back to quartz for an unknown activeId', async () => {
    const { useStore } = await load(legacyPayload({ activeId: 'gone' }))
    expect(useStore.getState().activeId).toBe('quartz-alpha')
  })

  it('refuses to remove any bundled record', async () => {
    const { useStore } = await load(null)
    expect(useStore.getState().removeMineral('halite')).toBeNull()
    expect(useStore.getState().removeMineral('calcite')).toBeNull()
    expect(useStore.getState().removeMineral('quartz-alpha')).toBeNull()
    expect(useStore.getState().removeMineral('beryl')).toBeNull()
    expect(useStore.getState().removeMineral('rutile')).toBeNull()
    expect(useStore.getState().removeMineral('gypsum')).toBeNull()
    expect(useStore.getState().removeMineral('pyrite')).toBeNull()
    expect(useStore.getState().removeMineral('forsterite')).toBeNull()
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
  })

  it('falls back to quartz when the active imported record is removed', async () => {
    const { useStore } = await load(legacyPayload({ imported: [importedRecord()], activeId: 'imported-test' }))
    useStore.getState().removeMineral('imported-test')
    expect(useStore.getState().activeId).toBe('quartz-alpha')
    expect(ids(useStore.getState().minerals)).toEqual(['quartz-alpha', 'halite', 'calcite', 'beryl', 'rutile', 'gypsum', 'pyrite', 'forsterite', 'grossular'])
  })
})