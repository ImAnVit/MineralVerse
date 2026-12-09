import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class FakeStorage {
  map = new Map<string, string>()
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value)
  }
  removeItem(key: string): void {
    this.map.delete(key)
  }
}

type Store = typeof import('./store')

let useStore: Store['useStore']
let storage: FakeStorage

beforeEach(async () => {
  vi.resetModules()
  storage = new FakeStorage()
  vi.stubGlobal('window', { localStorage: storage })
  const store = await import('./store')
  useStore = store.useStore
  await Promise.resolve()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('navigation menu state', () => {
  it('starts closed', () => {
    expect(useStore.getState().menuOpen).toBe(false)
  })

  it('closes when a destination is selected', () => {
    useStore.getState().setMenuOpen(true)
    useStore.getState().setPage('compare')
    expect(useStore.getState().page).toBe('compare')
    expect(useStore.getState().menuOpen).toBe(false)
  })

  it('closes when a mineral is chosen from the menu', () => {
    const second = useStore.getState().minerals[1]
    useStore.getState().setMenuOpen(true)
    useStore.getState().setActiveMineral(second.id)
    expect(useStore.getState().activeId).toBe(second.id)
    expect(useStore.getState().menuOpen).toBe(false)
  })

  it('is not written to persisted state', () => {
    useStore.getState().setMenuOpen(true)
    const persisted = JSON.parse(storage.map.get('mineralverse-v1') ?? '{}')
    expect(persisted.state).not.toHaveProperty('menuOpen')
    expect(useStore.getState().menuOpen).toBe(true)
  })
})
