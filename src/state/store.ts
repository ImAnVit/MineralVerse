import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MineralRecord } from '../types/mineral'
import { buildBerylRecord, buildCalciteRecord, buildForsteriteRecord, buildGrossularRecord, buildGypsumRecord, buildHaliteRecord, buildPyriteRecord, buildQuartzRecord, buildRutileRecord } from '../data/library'
import type { PaletteId } from '../lib/chemistry'
import { MAX_SUPERCELL_AXIS, clampSupercell, maxEqualSupercell } from '../lib/renderBudget'
import {
  PERSIST_KEY,
  PERSIST_VERSION,
  beginRehydration,
  createGuardedStorage,
  guardPersistedState,
  migratePersisted,
  type QuarantineEntry,
} from './persistGuard'

export type Page = 'explorer' | 'compare' | 'investigation' | 'import' | 'data'
export type Tab = 'structure' | 'chemistry' | 'spectroscopy' | 'geology'
export type DisplayMode = 'ball-stick' | 'spacefill' | 'polyhedral' | 'framework'
export type Quality = 'low' | 'medium' | 'high'
export type BackgroundId = 'space' | 'graphite' | 'blueprint'

export interface DisplaySettings {
  mode: DisplayMode
  quality: Quality
  palette: PaletteId
  background: BackgroundId
  supercell: [number, number, number]
  atomScale: number
  bondRadius: number
  showAtoms: boolean
  showBonds: boolean
  showPolyhedra: boolean
  showCell: boolean
  showAxes: boolean
  showLabels: boolean
  showGrid: boolean
  completeSurface: boolean
  autoRotate: boolean
  rotateSpeed: number
  bloom: boolean
}

export interface Toast {
  id: number
  message: string
  kind: 'success' | 'info' | 'warning' | 'danger'
  undo?: () => void
}

export type ViewCommandType = 'reset' | 'zoom-in' | 'zoom-out'

export interface PersistedState {
  display: DisplaySettings
  activeId: string
  compareSlots: (string | null)[]
  imported: MineralRecord[]
  quarantine: QuarantineEntry[]
}

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const coarsePointer =
  typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches

export const DEFAULT_DISPLAY: DisplaySettings = {
  mode: 'ball-stick',
  quality: coarsePointer ? 'medium' : 'high',
  palette: 'jmol',
  background: 'space',
  supercell: [2, 2, 2],
  atomScale: 0.5,
  bondRadius: 0.07,
  showAtoms: true,
  showBonds: true,
  showPolyhedra: false,
  showCell: true,
  showAxes: true,
  showLabels: false,
  showGrid: false,
  completeSurface: true,
  autoRotate: !prefersReducedMotion,
  rotateSpeed: 0.6,
  bloom: true,
}

const MODE_PRESETS: Record<DisplayMode, Partial<DisplaySettings>> = {
  'ball-stick': { showAtoms: true, showBonds: true, showPolyhedra: false, atomScale: 0.5 },
  spacefill: { showAtoms: true, showBonds: false, showPolyhedra: false, atomScale: 1.0 },
  polyhedral: { showAtoms: false, showBonds: false, showPolyhedra: true },
  framework: { showAtoms: false, showBonds: true, showPolyhedra: false },
}

let toastSeq = 1
let cmdSeq = 1

export interface AppState {
  page: Page
  tab: Tab
  minerals: MineralRecord[]
  activeId: string
  display: DisplaySettings
  selectedAtom: number | null
  compareSlots: (string | null)[]
  quarantine: QuarantineEntry[]
  toasts: Toast[]
  viewCmd: { seq: number; type: ViewCommandType }
  menuOpen: boolean
  setPage: (p: Page) => void
  setMenuOpen: (open: boolean) => void
  setTab: (t: Tab) => void
  setActiveMineral: (id: string) => void
  addMineral: (r: MineralRecord) => void
  addMinerals: (records: MineralRecord[]) => void
  removeMineral: (id: string) => MineralRecord | null
  setDisplay: (patch: Partial<DisplaySettings>) => void
  setMode: (m: DisplayMode) => void
  setSupercellAxis: (axis: 0 | 1 | 2, value: number) => void
  resetDisplay: () => void
  select: (key: number | null) => void
  setCompareSlot: (index: number, id: string | null) => void
  pushToast: (message: string, kind?: Toast['kind'], undo?: () => void) => void
  dismissToast: (id: number) => void
  sendViewCmd: (type: ViewCommandType) => void
}

const quartz = buildQuartzRecord()
const halite = buildHaliteRecord()
const calcite = buildCalciteRecord()
const beryl = buildBerylRecord()
const rutile = buildRutileRecord()
const gypsum = buildGypsumRecord()
const pyrite = buildPyriteRecord()
const forsterite = buildForsteriteRecord()
const grossular = buildGrossularRecord()
const BUNDLED_IDS = [quartz.id, halite.id, calcite.id, beryl.id, rutile.id, gypsum.id, pyrite.id, forsterite.id, grossular.id]

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      page: 'explorer',
      tab: 'structure',
      minerals: [quartz, halite, calcite, beryl, rutile, gypsum, pyrite, forsterite, grossular],
      activeId: quartz.id,
      display: DEFAULT_DISPLAY,
      selectedAtom: null,
      compareSlots: [quartz.id, null, null],
      quarantine: [],
      toasts: [],
      viewCmd: { seq: 0, type: 'reset' },
      menuOpen: false,

      setPage: (page) => set({ page, menuOpen: false }),
      setMenuOpen: (menuOpen) => set({ menuOpen }),
      setTab: (tab) => set({ tab }),
      setActiveMineral: (id) => {
        if (get().minerals.some((m) => m.id === id)) {
          set({ activeId: id, selectedAtom: null, page: 'explorer', menuOpen: false })
        }
      },
      addMineral: (r) =>
        set((s) => ({
          minerals: s.minerals.some((m) => m.id === r.id) ? s.minerals : [...s.minerals, r],
        })),
      // One set for the whole batch, so a restore cannot leave a partially
      // written library. persist writes on every set even when the state is
      // unchanged, so a no-op restore must not call set at all.
      addMinerals: (records) => {
        const known = new Set(get().minerals.map((m) => m.id))
        const added = records.filter((r) => !known.has(r.id))
        if (added.length === 0) return
        set((s) => ({ minerals: [...s.minerals, ...added] }))
      },
      removeMineral: (id) => {
        const rec = get().minerals.find((m) => m.id === id)
        if (!rec || rec.bundled) return null
        set((s) => ({
          minerals: s.minerals.filter((m) => m.id !== id),
          activeId: s.activeId === id ? quartz.id : s.activeId,
          compareSlots: s.compareSlots.map((slot) => (slot === id ? null : slot)),
          selectedAtom: s.activeId === id ? null : s.selectedAtom,
        }))
        return rec
      },
      setDisplay: (patch) => set((s) => ({ display: { ...s.display, ...patch } })),
      setMode: (mode) =>
        set((s) => ({ display: { ...s.display, mode, ...MODE_PRESETS[mode] } })),
      setSupercellAxis: (axis, value) =>
        set((s) => {
          const active = s.minerals.find((m) => m.id === s.activeId)
          const max = active
            ? maxEqualSupercell(active.structure, s.display.completeSurface)
            : MAX_SUPERCELL_AXIS
          const requested = [...s.display.supercell] as [number, number, number]
          requested[axis] = value
          return {
            display: { ...s.display, supercell: clampSupercell(requested, max) },
            selectedAtom: null,
          }
        }),
      resetDisplay: () => set({ display: { ...DEFAULT_DISPLAY }, selectedAtom: null }),
      select: (key) => set({ selectedAtom: key }),
      setCompareSlot: (index, id) =>
        set((s) => {
          const compareSlots = [...s.compareSlots]
          compareSlots[index] = id
          return { compareSlots }
        }),
      pushToast: (message, kind = 'info', undo) => {
        const id = toastSeq++
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, kind, undo }] }))
        window.setTimeout(() => get().dismissToast(id), 6000)
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      sendViewCmd: (type) => set({ viewCmd: { seq: cmdSeq++, type } }),
    }),
    {
      name: PERSIST_KEY,
      version: PERSIST_VERSION,
      // Deferred by a microtask: zustand hydrates synchronously inside create(),
      // so a rejected write during migration would otherwise reach useStore
      // before it is initialized.
      storage: createGuardedStorage<PersistedState>(
        PERSIST_KEY,
        () => window.localStorage,
        (d) => {
          queueMicrotask(() => useStore.getState().pushToast(d.message, d.severity))
        },
      ),
      onRehydrateStorage: () => {
        beginRehydration()
      },
      // migrate hands the raw partial to merge, which is where it is validated;
      // zustand nevertheless types the result as the partialized shape.
      migrate: (persisted, version) => migratePersisted(persisted, version) as PersistedState,
      partialize: (s): PersistedState => ({
        display: s.display,
        activeId: s.activeId,
        compareSlots: s.compareSlots,
        imported: s.minerals.filter((m) => !m.bundled),
        quarantine: s.quarantine,
      }),
      merge: (persisted, current) => {
        const p = guardPersistedState(persisted, BUNDLED_IDS)
        const minerals = [quartz, halite, calcite, beryl, rutile, gypsum, pyrite, forsterite, grossular, ...p.imported]
        const activeId = minerals.some((m) => m.id === p.activeId) ? (p.activeId as string) : quartz.id
        const slots = (p.compareSlots ?? current.compareSlots).map((slot) =>
          slot && minerals.some((m) => m.id === slot) ? slot : slot === quartz.id ? quartz.id : null,
        )
        return {
          ...current,
          display: { ...DEFAULT_DISPLAY, ...((p.display ?? {}) as Partial<DisplaySettings>) },
          minerals,
          activeId,
          compareSlots: slots,
          quarantine: p.quarantine,
          // Negative ids keep these apart from the pushToast sequence.
          toasts: p.diagnostics.map((d, i) => ({ id: -1 - i, message: d.message, kind: d.severity })),
        }
      },
    },
  ),
)

export const useActiveMineral = (): MineralRecord => {
  const minerals = useStore((s) => s.minerals)
  const activeId = useStore((s) => s.activeId)
  return minerals.find((m) => m.id === activeId) ?? minerals[0]
}