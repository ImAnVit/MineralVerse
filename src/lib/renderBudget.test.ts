import { describe, expect, it } from 'vitest'
import {
  ATOM_INSTANCE_BUDGET,
  budgetUnavailableMessage,
  clampSupercell,
  formatSupercell,
  maxEqualSupercell,
  resolveSupercellBudget,
  sanitizeSupercell,
  supercellReductionNotice,
} from './renderBudget'
import { buildSupercell } from './crystal'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildForsteriteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
} from '../data/library'
import type { Lattice, UnitCellAtom } from '../types/mineral'

const LATTICE: Lattice = { a: 10, b: 10, c: 10, alpha: 90, beta: 90, gamma: 90 }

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

// Dense cells: 1×1×1 already carries bonded surface images.
const cell160 = { atoms: grid(4, 4, 10), lattice: LATTICE }
const cell200 = { atoms: grid(5, 4, 10), lattice: LATTICE }
const cell2401 = { atoms: grid(1, 1, 2401), lattice: LATTICE }

const BUNDLED = [
  buildQuartzRecord(),
  buildHaliteRecord(),
  buildCalciteRecord(),
  buildBerylRecord(),
  buildRutileRecord(),
  buildGypsumRecord(),
  buildPyriteRecord(),
  buildForsteriteRecord(),
]

function displayed(structure: typeof cell160, n: number, surface: boolean): number {
  return buildSupercell(structure.atoms, structure.lattice, [n, n, n], surface).atoms.length
}

describe('shared instance budget', () => {
  it('is exactly 2,400', () => {
    expect(ATOM_INSTANCE_BUDGET).toBe(2400)
  })

  it('sanitizes malformed requested dimensions into 1..3', () => {
    expect(sanitizeSupercell([0, 9, 2.6])).toEqual([1, 3, 3])
    expect(sanitizeSupercell([-4, Number.NaN, 2])).toEqual([1, 1, 2])
    expect(sanitizeSupercell(undefined)).toEqual([1, 1, 1])
  })

  it('clamps every axis to the supported maximum', () => {
    expect(clampSupercell([3, 3, 3], 2)).toEqual([2, 2, 2])
    expect(clampSupercell([1, 3, 2], 2)).toEqual([1, 2, 2])
    expect(clampSupercell([2, 2, 2], 3)).toEqual([2, 2, 2])
  })
})

describe('maximum equal-axis supercell', () => {
  it('finds 2 for a 160-atom dense cell, counting surface images', () => {
    expect(displayed(cell160, 1, true)).toBe(416)
    expect(displayed(cell160, 2, true)).toBe(2240)
    expect(maxEqualSupercell(cell160, true)).toBe(2)
    expect(displayed(cell160, 2, true)).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
  })

  it('accounts for completeSurface when the shell pushes a build over budget', () => {
    expect(displayed(cell200, 2, true)).toBe(2712)
    expect(maxEqualSupercell(cell200, true)).toBe(1)
    expect(maxEqualSupercell(cell200, false)).toBe(2)
    expect(displayed(cell200, 2, false)).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
  })

  it('keeps 3 for forsterite and beryl', () => {
    for (const record of [buildForsteriteRecord(), buildBerylRecord()]) {
      expect(maxEqualSupercell(record.structure, true), record.id).toBe(3)
    }
  })

  it('returns 0 when even 1×1×1 is over budget', () => {
    expect(maxEqualSupercell(cell2401, true)).toBe(0)
    expect(maxEqualSupercell(cell2401, false)).toBe(0)
  })
})

describe('requested versus effective supercell', () => {
  it('clamps a stale [3,3,3] request while preserving the request', () => {
    const budget = resolveSupercellBudget(cell200, true, [3, 3, 3])
    expect(budget.max).toBe(1)
    expect(budget.requested).toEqual([3, 3, 3])
    expect(budget.effective).toEqual([1, 1, 1])
  })

  it('follows the completeSurface setting for the same structure', () => {
    expect(resolveSupercellBudget(cell200, true, [3, 3, 3]).effective).toEqual([1, 1, 1])
    expect(resolveSupercellBudget(cell200, false, [3, 3, 3]).effective).toEqual([2, 2, 2])
  })

  it('leaves a fitting request untouched', () => {
    const budget = resolveSupercellBudget(cell160, true, [1, 2, 1])
    expect(budget.effective).toEqual([1, 2, 1])
    expect(supercellReductionNotice(budget.requested, budget.effective)).toBeNull()
  })

  it('has no effective supercell when 1×1×1 is impossible', () => {
    const budget = resolveSupercellBudget(cell2401, true, [3, 3, 3])
    expect(budget.max).toBe(0)
    expect(budget.effective).toBeNull()
    expect(supercellReductionNotice(budget.requested, budget.effective)).toBeNull()
  })

  it('builds every effective supercell within budget', () => {
    for (const record of BUNDLED) {
      for (let a = 1; a <= 3; a++)
        for (let b = 1; b <= 3; b++)
          for (let c = 1; c <= 3; c++) {
            const budget = resolveSupercellBudget(record.structure, true, [a, b, c])
            const effective = budget.effective!
            for (let i = 0; i < 3; i++) expect(effective[i], record.id).toBeLessThanOrEqual([a, b, c][i])
            const built = buildSupercell(record.structure.atoms, record.structure.lattice, effective, true)
            expect(built.atoms.length, `${record.id} ${effective.join('x')}`).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
          }
    }
  }, 60_000)
})

describe('budget messages', () => {
  it('formats supercells with a multiplication sign', () => {
    expect(formatSupercell([2, 2, 2])).toBe('2×2×2')
  })

  it('explains an automatic reduction once as derived status text', () => {
    const notice = supercellReductionNotice([3, 3, 3], [2, 2, 2])!
    expect(notice).toContain('2×2×2')
    expect(notice).toContain('3×3×3')
    expect(notice).toContain('2,400')
  })

  it('explains unavailability in atom counts', () => {
    const message = budgetUnavailableMessage(2401)
    expect(message).toContain('3D display is unavailable')
    expect(message).toContain('2,401')
    expect(message).toContain('2,400')
    expect(message).toContain('scientific data tabs')
  })
})

describe('monotonicity of displayed counts', () => {
  it('holds for all 27 axis combinations of the 160-atom cell', () => {
    const counts = new Map<string, number>()
    for (let a = 1; a <= 3; a++)
      for (let b = 1; b <= 3; b++)
        for (let c = 1; c <= 3; c++) {
          counts.set(`${a},${b},${c}`, displayedAxes(a, b, c))
        }
    for (let a = 1; a <= 3; a++)
      for (let b = 1; b <= 3; b++)
        for (let c = 1; c <= 3; c++) {
          const here = counts.get(`${a},${b},${c}`)!
          for (const [na, nb, nc] of [
            [a + 1, b, c],
            [a, b + 1, c],
            [a, b, c + 1],
          ]) {
            if (na > 3 || nb > 3 || nc > 3) continue
            expect(counts.get(`${na},${nb},${nc}`)!, `${a},${b},${c} -> ${na},${nb},${nc}`).toBeGreaterThanOrEqual(here)
          }
        }
  }, 60_000)

  it('holds for every bundled mineral across all 27 requests', () => {
    for (const record of BUNDLED) {
      const counts = new Map<string, number>()
      for (let a = 1; a <= 3; a++)
        for (let b = 1; b <= 3; b++)
          for (let c = 1; c <= 3; c++) {
            const built = buildSupercell(record.structure.atoms, record.structure.lattice, [a, b, c], true)
            counts.set(`${a},${b},${c}`, built.atoms.length)
            expect(built.atoms.length, `${record.id} ${a}×${b}×${c}`).toBeLessThanOrEqual(ATOM_INSTANCE_BUDGET)
          }
      for (let a = 1; a <= 3; a++)
        for (let b = 1; b <= 3; b++)
          for (let c = 1; c <= 3; c++) {
            const here = counts.get(`${a},${b},${c}`)!
            for (const [na, nb, nc] of [
              [a + 1, b, c],
              [a, b + 1, c],
              [a, b, c + 1],
            ]) {
              if (na > 3 || nb > 3 || nc > 3) continue
              expect(counts.get(`${na},${nb},${nc}`)!, `${record.id} ${a},${b},${c} -> ${na},${nb},${nc}`).toBeGreaterThanOrEqual(here)
            }
          }
    }
  }, 60_000)
})

function displayedAxes(a: number, b: number, c: number): number {
  return buildSupercell(cell160.atoms, cell160.lattice, [a, b, c], true).atoms.length
}
