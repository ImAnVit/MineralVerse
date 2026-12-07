import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildQuartzRecord } from '../data/library'
import { buildSupercell } from '../lib/crystal'
import { ATOM_INSTANCE_BUDGET, resolveSupercellBudget } from '../lib/renderBudget'
import type { MineralRecord, UnitCellAtom } from '../types/mineral'

const KEY = 'mineralverse-v1'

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

function grid(nx: number, ny: number, nz: number): UnitCellAtom[] {
  const atoms: UnitCellAtom[] = []
  let id = 0
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++)
      for (let k = 0; k < nz; k++) {
        atoms.push({ id, element: 'Si', label: `Si${id}`, fract: [i / nx, j / ny, k / nz], siteIndex: id, occupancy: 1 })
        id++
      }
  return atoms
}

function importedWithAtoms(id: string, atoms: UnitCellAtom[]): MineralRecord {
  const record = structuredClone(buildQuartzRecord())
  record.id = id
  record.name = id
  record.bundled = false
  record.properties = null
  record.raman = null
  record.geology = null
  record.sources = []
  record.structure.atoms = atoms
  record.structure.lattice = { a: 10, b: 10, c: 10, alpha: 90, beta: 90, gamma: 90 }
  return record
}

type Store = typeof import('./store')

let store: Store
let useStore: Store['useStore']

beforeEach(async () => {
  vi.resetModules()
  const storage = new FakeStorage()
  vi.stubGlobal('window', { localStorage: storage })
  store = await import('./store')
  useStore = store.useStore
  await Promise.resolve()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function addAndActivate(id: string, atoms: UnitCellAtom[]): MineralRecord {
  const record = importedWithAtoms(id, atoms)
  useStore.getState().addMineral(record)
  useStore.getState().setActiveMineral(id)
  return record
}

function effective() {
  const s = useStore.getState()
  const active = s.minerals.find((m) => m.id === s.activeId)!
  return resolveSupercellBudget(active.structure, s.display.completeSurface, s.display.supercell)
}

describe('viewer budget against the live store', () => {
  it('clamps a stale [3,3,3] when switching to a denser imported cell', () => {
    useStore.getState().setDisplay({ supercell: [3, 3, 3] })
    addAndActivate('imported-160', grid(4, 4, 10))

    expect(useStore.getState().display.supercell).toEqual([3, 3, 3])
    const budget = effective()
    expect(budget.max).toBe(2)
    expect(budget.effective).toEqual([2, 2, 2])
    const active = useStore.getState().minerals.find((m) => m.id === 'imported-160')!
    const built = buildSupercell(active.structure.atoms, active.structure.lattice, budget.effective!, true)
    expect(built.atoms.length).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
  })

  it('re-clamps when completeSurface changes', () => {
    useStore.getState().setDisplay({ supercell: [3, 3, 3] })
    addAndActivate('imported-200', grid(5, 4, 10))

    expect(effective().effective).toEqual([1, 1, 1])

    useStore.getState().setDisplay({ completeSurface: false })
    expect(useStore.getState().display.supercell).toEqual([3, 3, 3])
    expect(effective().effective).toEqual([2, 2, 2])

    useStore.getState().setDisplay({ completeSurface: true })
    expect(effective().effective).toEqual([1, 1, 1])
  })

  it('normalizes every axis when the user changes one', () => {
    useStore.getState().setDisplay({ supercell: [3, 3, 3] })
    addAndActivate('imported-200', grid(5, 4, 10))

    useStore.getState().setSupercellAxis(0, 3)
    expect(useStore.getState().display.supercell).toEqual([1, 1, 1])

    useStore.getState().setDisplay({ completeSurface: false, supercell: [3, 3, 3] })
    useStore.getState().setSupercellAxis(0, 3)
    expect(useStore.getState().display.supercell).toEqual([2, 2, 2])

    useStore.getState().setSupercellAxis(0, 1)
    expect(useStore.getState().display.supercell).toEqual([1, 2, 2])
  })

  it('keeps 3 for a bundled mineral with a fitting cell', () => {
    useStore.getState().setDisplay({ supercell: [3, 3, 3] })
    useStore.getState().setSupercellAxis(2, 3)
    expect(useStore.getState().display.supercell).toEqual([3, 3, 3])
    expect(effective().effective).toEqual([3, 3, 3])
  })

  it('restores the fitting request after leaving a dense mineral', () => {
    useStore.getState().setDisplay({ supercell: [3, 3, 3] })
    addAndActivate('imported-200', grid(5, 4, 10))
    expect(effective().effective).toEqual([1, 1, 1])

    useStore.getState().setActiveMineral(buildQuartzRecord().id)
    expect(effective().effective).toEqual([3, 3, 3])
  })
})
