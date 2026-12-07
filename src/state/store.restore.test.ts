import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildBerylRecord, buildCalciteRecord, buildForsteriteRecord, buildGrossularRecord, buildGypsumRecord, buildHaliteRecord, buildPyriteRecord, buildQuartzRecord, buildRutileRecord } from '../data/library'
import type { MineralRecord } from '../types/mineral'

const KEY = 'mineralverse-v1'
const quartz = buildQuartzRecord()
const halite = buildHaliteRecord()
const calcite = buildCalciteRecord()
const beryl = buildBerylRecord()
const rutile = buildRutileRecord()
const gypsum = buildGypsumRecord()
const pyrite = buildPyriteRecord()
const forsterite = buildForsteriteRecord()
const grossular = buildGrossularRecord()

class FakeStorage {
  map = new Map<string, string>()
  writes = 0
  getItem(key: string): string | null { return this.map.has(key) ? this.map.get(key)! : null }
  setItem(key: string, value: string): void { this.writes++; this.map.set(key, value) }
  removeItem(key: string): void { this.map.delete(key) }
}

function importedRecord(id: string): MineralRecord {
  const r = structuredClone(quartz)
  r.id = id
  r.bundled = false
  r.properties = null
  r.raman = null
  r.geology = null
  r.sources = []
  return r
}

async function load(payload: string | null) {
  vi.resetModules()
  const storage = new FakeStorage()
  if (payload !== null) storage.setItem(KEY, payload)
  vi.stubGlobal('window', { localStorage: storage })
  const store = await import('./store')
  await Promise.resolve()
  return { ...store, storage }
}

describe('addMinerals', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

  it('commits a whole batch in a single write and keeps all nine bundled records', async () => {
    const { useStore, storage } = await load(null)
    const before = storage.writes
    const batch = [importedRecord('imported-a'), importedRecord('imported-b')]
    useStore.getState().addMinerals(batch)
    expect(storage.writes - before).toBe(1)
    const ids = useStore.getState().minerals.map((m) => m.id)
    expect(ids).toStrictEqual([quartz.id, halite.id, calcite.id, beryl.id, rutile.id, gypsum.id, pyrite.id, forsterite.id, grossular.id, 'imported-a', 'imported-b'])
  })

  it('is idempotent and never overwrites an existing id', async () => {
    const { useStore } = await load(null)
    const a = importedRecord('imported-a')
    useStore.getState().addMinerals([a])
    const changed = { ...a, name: 'Different' }
    useStore.getState().addMinerals([changed, importedRecord('imported-b')])
    const minerals = useStore.getState().minerals
    expect(minerals.filter((m) => m.id === 'imported-a')).toHaveLength(1)
    expect(minerals.find((m) => m.id === 'imported-a')?.name).toBe(a.name)
    expect(minerals.some((m) => m.id === 'imported-b')).toBe(true)
  })

  it('does not write at all when every record is already present', async () => {
    const { useStore, storage } = await load(null)
    const a = importedRecord('imported-a')
    useStore.getState().addMinerals([a])
    const before = storage.writes
    useStore.getState().addMinerals([a])
    expect(storage.writes).toBe(before)
  })

  it('leaves the persisted payload intact apart from the appended records', async () => {
    const { useStore, storage } = await load(null)
    useStore.getState().addMinerals([importedRecord('imported-a')])
    const raw = JSON.parse(storage.getItem(KEY)!)
    expect(raw.version).toBe(1)
    expect(raw.state.imported.map((r: MineralRecord) => r.id)).toStrictEqual(['imported-a'])
    expect(raw.state.imported[0].structure.rawCif).toBe(quartz.structure.rawCif)
  })
})