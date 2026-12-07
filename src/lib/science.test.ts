import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCif, parseCifNumber, parseSymop, cellVolume } from '../lib/cif'
import {
  bondCutoff,
  buildSupercell,
  densityFromCell,
  dSpacing,
  findPolyhedra,
  geometryStats,
  latticeVectors,
  powderReflections,
  type Bond,
  type DisplayAtom,
  type Vec3,
} from '../lib/crystal'
import { canonicalFormula, molarMass, parseFormula, weightFractions } from '../lib/chemistry'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
} from '../data/library'
import type { MineralRecord } from '../types/mineral'

const cifText = readFileSync(join(__dirname, '../data/quartz.cif'), 'utf8')
const parsed = parseCif(cifText, 'test quartz')

describe('CIF parser — α-quartz (COD 9000775)', () => {
  it('parses without errors', () => {
    expect(parsed.report.errors).toEqual([])
    expect(parsed.structure).not.toBeNull()
  })

  it('reads the published cell', () => {
    const s = parsed.structure!
    expect(s.lattice.a).toBeCloseTo(4.916, 4)
    expect(s.lattice.b).toBeCloseTo(4.916, 4)
    expect(s.lattice.c).toBeCloseTo(5.4054, 4)
    expect(s.lattice.gamma).toBe(120)
    expect(s.volume).toBeCloseTo(113.131, 2)
    expect(s.z).toBe(3)
  })

  it('identifies space group P3₂21 (#154), trigonal', () => {
    const s = parsed.structure!
    expect(s.spaceGroupName.replace(/\s+/g, '')).toBe('P3221')
    expect(s.spaceGroupNumber).toBe(154)
    expect(s.crystalSystem).toBe('trigonal')
    expect(s.symmetryOperations.length).toBe(6)
  })

  it('expands 2 asymmetric sites to 3 Si + 6 O = 9 atoms', () => {
    const s = parsed.structure!
    expect(s.sites.length).toBe(2)
    expect(s.atoms.length).toBe(9)
    expect(s.atoms.filter((a) => a.element === 'Si').length).toBe(3)
    expect(s.atoms.filter((a) => a.element === 'O').length).toBe(6)
    expect(s.sites[0].multiplicity).toBe(3)
    expect(s.sites[1].multiplicity).toBe(6)
  })

  it('keeps fractional coordinates in [0,1)', () => {
    for (const a of parsed.structure!.atoms) {
      for (const f of a.fract) {
        expect(f).toBeGreaterThanOrEqual(0)
        expect(f).toBeLessThan(1)
      }
    }
  })

  it('captures anisotropic displacement parameters', () => {
    const si = parsed.structure!.sites.find((s) => s.element === 'Si')!
    expect(si.uij).not.toBeNull()
    expect(si.uij![0]).toBeCloseTo(0.00854, 5)
  })

  it('reads citation metadata and diffraction density', () => {
    expect(parsed.meta.citation).toContain('Levien')
    expect(parsed.meta.citation).toContain('1980')
    expect(parsed.structure!.densityDiffraction).toBeCloseTo(2.646, 3)
  })
})

describe('symmetry operation parsing', () => {
  it('handles fractional translations and sign flips', () => {
    const op = parseSymop('-y, x-y, z+1/3')!
    expect(op.rot).toEqual([
      [0, -1, 0],
      [1, -1, 0],
      [0, 0, 1],
    ])
    expect(op.trans[2]).toBeCloseTo(1 / 3, 10)
  })

  it('handles 2/3-z', () => {
    const op = parseSymop('y, x, 2/3-z')!
    expect(op.rot[2][2]).toBe(-1)
    expect(op.trans[2]).toBeCloseTo(2 / 3, 10)
  })

  it('rejects non-linear operations', () => {
    expect(parseSymop('2*x, y, z')).toBeNull()
    expect(parseSymop('x*y, y, z')).toBeNull()
  })
})

describe('number parsing', () => {
  it('strips standard uncertainties', () => {
    expect(parseCifNumber('0.46970(12)')).toBeCloseTo(0.4697, 6)
    expect(parseCifNumber('4.916')).toBeCloseTo(4.916, 6)
    expect(parseCifNumber('-0.5(2)')).toBeCloseTo(-0.5, 6)
    expect(parseCifNumber('?')).toBeNull()
    expect(parseCifNumber('.')).toBeNull()
  })
})

describe('crystal geometry — α-quartz', () => {
  const s = parsed.structure!

  it('computes hexagonal lattice vectors with 120° between a and b', () => {
    const [va, vb] = latticeVectors(s.lattice)
    const dot = va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]
    const cosGamma = dot / (Math.hypot(...va) * Math.hypot(...vb))
    expect(cosGamma).toBeCloseTo(-0.5, 6)
  })

  it('cell volume matches the published value', () => {
    expect(cellVolume(s.lattice)).toBeCloseTo(113.131, 1)
  })

  it('finds 12 Si–O bonds per unit cell, all ≈1.6 Å', () => {
    const sc = buildSupercell(s.atoms, s.lattice, [1, 1, 1], true)
    const siO = sc.bonds.filter((b) => {
      const e = [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('')
      return e === 'OSi'
    })
    expect(siO.length).toBeGreaterThanOrEqual(12)
    for (const b of siO) {
      expect(b.length).toBeGreaterThan(1.55)
      expect(b.length).toBeLessThan(1.65)
    }
    const stats = geometryStats(sc.atoms, sc.bonds)
    const bondStat = stats.bondStats.find((b) => b.pair === 'O–Si')!
    expect(bondStat.mean).toBeGreaterThan(1.59)
    expect(bondStat.mean).toBeLessThan(1.62)
  })

  it('produces tetrahedral O–Si–O angles near 109.5° and bridging Si–O–Si near 144°', () => {
    const sc = buildSupercell(s.atoms, s.lattice, [2, 2, 2], true)
    const stats = geometryStats(sc.atoms, sc.bonds)
    const tet = stats.angleStats.find((a) => a.label === 'O–Si–O')!
    expect(tet.mean).toBeGreaterThan(107)
    expect(tet.mean).toBeLessThan(112)
    const bridge = stats.angleStats.find((a) => a.label === 'Si–O–Si')!
    expect(bridge.mean).toBeGreaterThan(138)
    expect(bridge.mean).toBeLessThan(150)
  })

  it('every core Si has exactly 4 oxygen neighbours (complete framework)', () => {
    const sc = buildSupercell(s.atoms, s.lattice, [2, 2, 2], true)
    const poly = findPolyhedra(sc.atoms, sc.bonds)
    const coreSi = sc.atoms.filter((a) => a.element === 'Si' && !a.boundary)
    expect(coreSi.length).toBe(24)
    for (const p of poly) expect(p.vertices.length).toBe(4)
    const centerKeys = new Set(poly.map((p) => p.centerKey))
    for (const a of coreSi) expect(centerKeys.has(a.key)).toBe(true)
  })

  it('supercell atom counts scale as n³ for the core', () => {
    const sc = buildSupercell(s.atoms, s.lattice, [3, 3, 3], false)
    expect(sc.atoms.length).toBe(9 * 27)
  })

  it('calculated density ≈ 2.65 g/cm³', () => {
    const rho = densityFromCell(3, molarMass('SiO2'), s.volume)
    expect(rho).toBeGreaterThan(2.6)
    expect(rho).toBeLessThan(2.7)
    expect(rho).toBeCloseTo(2.646, 1)
  })

  it('d-spacing of (101) ≈ 3.34 Å — the strongest quartz powder line', () => {
    const d = dSpacing(s.lattice, 1, 0, 1)
    expect(d).toBeGreaterThan(3.3)
    expect(d).toBeLessThan(3.38)
    const refl = powderReflections(s.lattice)
    const r101 = refl.find((r) => r.h === 1 && r.k === 0 && r.l === 1)!
    expect(r101.twoTheta).toBeGreaterThan(26)
    expect(r101.twoTheta).toBeLessThan(27.2)
  })
})

describe('chemistry', () => {
  it('parses SiO2', () => {
    expect(parseFormula('SiO2')).toEqual([
      { element: 'Si', count: 1 },
      { element: 'O', count: 2 },
    ])
  })

  it('molar mass of SiO2 ≈ 60.08 g/mol', () => {
    expect(molarMass('SiO2')).toBeCloseTo(60.083, 2)
  })

  it('weight fractions sum to 1 with O ≈ 53.3%', () => {
    const wf = weightFractions('SiO2')
    const sum = wf.reduce((s, w) => s + w.fraction, 0)
    expect(sum).toBeCloseTo(1, 10)
    expect(wf.find((w) => w.element === 'O')!.fraction).toBeCloseTo(0.5326, 3)
  })

  it('parses parentheses and hydrates', () => {
    expect(parseFormula('Ca(OH)2')).toEqual([
      { element: 'Ca', count: 1 },
      { element: 'O', count: 2 },
      { element: 'H', count: 2 },
    ])
    const gypsum = parseFormula('CaSO4·2H2O')
    expect(gypsum.find((p) => p.element === 'H')!.count).toBe(4)
    expect(gypsum.find((p) => p.element === 'O')!.count).toBe(6)
  })

  it('canonicalFormula orders cations first (CIF Hill order → mineral convention)', () => {
    expect(canonicalFormula('O2 Si')).toBe('SiO2')
    expect(canonicalFormula('O2Si')).toBe('SiO2')
    expect(canonicalFormula('SiO2')).toBe('SiO2')
    expect(canonicalFormula('O3 Al2')).toBe('Al2O3')
    expect(canonicalFormula('O2 Ti')).toBe('TiO2')
    expect(canonicalFormula('S2 Fe')).toBe('FeS2')
    expect(canonicalFormula('O3 C Ca')).toBe('CaCO3')
    expect(canonicalFormula('Al2 Be3 O18 Si6')).toBe('Be3Al2Si6O18')
  })

  it('canonicalFormula preserves counts and is mass-invariant', () => {
    expect(molarMass(canonicalFormula('O2 Si'))).toBeCloseTo(molarMass('SiO2'), 6)
    expect(canonicalFormula('CaMg(CO3)2')).toBe('CaMgC2O6')
  })
})

// A coordination polyhedron is a cation surrounded by its anion ligands. The
// covalent-radius bond cutoff also catches cation–cation contacts (Al–Be in
// beryl, Na–Na in halite, Ca–Ca in calcite), which are not ligands.
describe('coordination polyhedra — only anion ligands count', () => {
  function corePolyhedra(record: MineralRecord) {
    const sc = buildSupercell(record.structure.atoms, record.structure.lattice, [1, 1, 1], true)
    const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
    const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
    return { sc, poly }
  }

  function elementAt(atoms: DisplayAtom[], v: Vec3): string {
    const hit = atoms.find(
      (a) => Math.hypot(a.cart[0] - v[0], a.cart[1] - v[1], a.cart[2] - v[2]) < 1e-9,
    )
    if (!hit) throw new Error('polyhedron vertex matches no atom in the supercell')
    return hit.element
  }

  function expectEnvironment(
    record: MineralRecord,
    center: string,
    centers: number,
    ligand: string,
    coordination: number,
    minD: number,
    maxD: number,
  ) {
    const { sc, poly } = corePolyhedra(record)
    const mine = poly.filter((p) => p.element === center)
    expect(mine.length, `${center} core centres`).toBe(centers)
    for (const p of mine) {
      expect(p.vertices.length, `${center} coordination number`).toBe(coordination)
      for (const v of p.vertices) {
        expect(elementAt(sc.atoms, v), `${center} ligand element`).toBe(ligand)
        const d = Math.hypot(v[0] - p.center[0], v[1] - p.center[1], v[2] - p.center[2])
        expect(d, `${center}–${ligand} distance`).toBeGreaterThanOrEqual(minD)
        expect(d, `${center}–${ligand} distance`).toBeLessThanOrEqual(maxD)
      }
    }
  }

  describe('Beryl (COD 9001018)', () => {
    const beryl = buildBerylRecord()

    it('Be is tetrahedral: six core centres, four O each at ≈1.6558 Å', () => {
      expectEnvironment(beryl, 'Be', 6, 'O', 4, 1.655, 1.657)
    })

    it('Al is octahedral: four core centres, six O each at ≈1.9064–1.9065 Å', () => {
      expectEnvironment(beryl, 'Al', 4, 'O', 6, 1.906, 1.907)
    })

    it('Si is tetrahedral: twelve core centres, four O each at ≈1.5941–1.6188 Å', () => {
      expectEnvironment(beryl, 'Si', 12, 'O', 4, 1.594, 1.619)
    })

    it('Al–Be contacts at ≈2.6581 Å stay in the bond list but never become ligands', () => {
      const { sc, poly } = corePolyhedra(beryl)
      const alBe = sc.bonds.filter((b) => {
        const pair = [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('')
        return pair === 'AlBe'
      })
      expect(alBe.length).toBe(16)
      for (const b of alBe) expect(b.length).toBeCloseTo(2.6581, 3)
      // The cutoff that admits them is (1.21 + 1.02) × 1.25 = 2.7875 Å.
      expect(bondCutoff('Al', 'Be')).toBeCloseTo(2.7875, 6)
      for (const p of poly) {
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
    })

    it('reports exactly the three expected core environments and no others', () => {
      const { poly } = corePolyhedra(beryl)
      const tally: Record<string, number> = {}
      for (const p of poly) tally[`${p.element}${p.vertices.length}`] = (tally[`${p.element}${p.vertices.length}`] ?? 0) + 1
      expect(tally).toStrictEqual({ Be4: 6, Al6: 4, Si4: 12 })
    })
  })

  describe('Halite', () => {
    const halite = buildHaliteRecord()

    it('Na is octahedral: four core centres, six Cl each at ≈2.7266 Å', () => {
      expectEnvironment(halite, 'Na', 4, 'Cl', 6, 2.726, 2.727)
    })

    it('Na–Na contacts at ≈3.8561 Å never become ligands', () => {
      const { sc, poly } = corePolyhedra(halite)
      const naNa = sc.bonds.filter(
        (b) => sc.atoms[b.a].element === 'Na' && sc.atoms[b.b].element === 'Na',
      )
      expect(naNa.length).toBe(42)
      for (const p of poly) {
        expect(p.vertices.length).toBe(6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('Cl')
      }
    })
  })

  describe('Calcite', () => {
    const calcite = buildCalciteRecord()

    it('Ca is octahedral: six core centres, six O each at ≈2.3596 Å', () => {
      expectEnvironment(calcite, 'Ca', 6, 'O', 6, 2.359, 2.36)
    })

    it('Ca–Ca contacts at ≈4.0471 Å create neither ligands nor spurious polyhedra', () => {
      const { sc, poly } = corePolyhedra(calcite)
      const caCa = sc.bonds.filter(
        (b) => sc.atoms[b.a].element === 'Ca' && sc.atoms[b.b].element === 'Ca',
      )
      expect(caCa.length).toBe(31)
      expect(poly.length).toBe(6)
      // Surface Ca with only two O ligands must not yield a degenerate hull.
      expect(findPolyhedra(sc.atoms, sc.bonds).length).toBe(6)
      for (const p of poly) {
        expect(p.element).toBe('Ca')
        expect(p.vertices.length).toBe(6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
    })
  })

  describe('Rutile (COD 9004141)', () => {
    const rutile = buildRutileRecord()

    it('Ti is octahedral: two core centres, six O each at ≈1.9472–1.9818 Å', () => {
      expectEnvironment(rutile, 'Ti', 2, 'O', 6, 1.947, 1.982)
    })

    it('splits each TiO6 into four equatorial and two apical Ti–O contacts', () => {
      const { sc, poly } = corePolyhedra(rutile)
      for (const p of poly) {
        const d = p.vertices
          .map((v) => Math.hypot(v[0] - p.center[0], v[1] - p.center[1], v[2] - p.center[2]))
          .sort((a, b) => a - b)
        expect(d.slice(0, 4).every((x) => Math.abs(x - 1.9472) < 0.0005)).toBe(true)
        expect(d.slice(4).every((x) => Math.abs(x - 1.9818) < 0.0005)).toBe(true)
        expect(d[4]).toBeGreaterThan(d[3])
      }
      expect(sc.atoms.filter((a) => a.element === 'Ti' && !a.boundary).length).toBe(2)
    })

    it('Ti–Ti contacts at ≈2.959–3.569 Å stay in the bond list but never become ligands', () => {
      const { sc, poly } = corePolyhedra(rutile)
      const tiTi = sc.bonds.filter(
        (b) => sc.atoms[b.a].element === 'Ti' && sc.atoms[b.b].element === 'Ti',
      )
      expect(tiTi.length).toBe(19)
      for (const b of tiTi) {
        expect(b.length).toBeGreaterThanOrEqual(2.959)
        expect(b.length).toBeLessThanOrEqual(3.569)
      }
      // The cutoff that admits them is (1.60 + 1.60) × 1.25 = 4.0 Å.
      expect(bondCutoff('Ti', 'Ti')).toBeCloseTo(4.0, 6)
      for (const p of poly) {
        expect(p.element).toBe('Ti')
        expect(p.vertices.length).toBe(6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
    })

    it('produces exactly two core TiO6 and no spurious Ti-centred polyhedra', () => {
      const { sc, poly } = corePolyhedra(rutile)
      const tally: Record<string, number> = {}
      for (const p of poly) tally[`${p.element}${p.vertices.length}`] = (tally[`${p.element}${p.vertices.length}`] ?? 0) + 1
      expect(tally).toStrictEqual({ Ti6: 2 })
      // Surface Ti with fewer than four O ligands must not yield a degenerate hull.
      expect(findPolyhedra(sc.atoms, sc.bonds).length).toBe(2)
    })

    it('keeps the O–Ti–O and Ti–O–Ti angles of the distorted octahedron', () => {
      const sc = buildSupercell(rutile.structure.atoms, rutile.structure.lattice, [1, 1, 1], true)
      const stats = geometryStats(sc.atoms, sc.bonds)
      const oct = stats.angleStats.find((a) => a.label === 'O–Ti–O')!
      expect(oct.mean).toBeGreaterThan(106)
      expect(oct.mean).toBeLessThan(108)
      const bridge = stats.angleStats.find((a) => a.label === 'Ti–O–Ti')!
      expect(bridge.mean).toBeCloseTo(120, 3)
    })

    it('scales to 54 core TiO6 at 3×3×3 with every ligand an oxygen', () => {
      const sc = buildSupercell(rutile.structure.atoms, rutile.structure.lattice, [3, 3, 3], true)
      expect(sc.atoms.length).toBe(323)
      expect(sc.atoms.filter((a) => !a.boundary).length).toBe(6 * 27)
      expect(sc.bonds.length).toBe(784)
      const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
      const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
      const tally: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        tally[k] = (tally[k] ?? 0) + 1
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
      expect(tally).toStrictEqual({ Ti6: 54 })
    })
  })

  describe('α-Quartz is unchanged', () => {
    it('Si stays tetrahedral: three core centres, four O each', () => {
      expectEnvironment(buildQuartzRecord(), 'Si', 3, 'O', 4, 1.6, 1.62)
    })
  })

  describe('the rule is general, not mineral-specific', () => {
    // Each synthetic atom is its own crystallographic site unless a test says
    // otherwise: two different elements can never be symmetry copies of one site.
    function atom(key: number, element: string, cart: Vec3, siteIndex = key): DisplayAtom {
      return {
        key,
        element,
        label: `${element}${key}`,
        cart,
        fract: [0, 0, 0],
        cellOffset: [0, 0, 0],
        siteIndex,
        boundary: false,
        occupancy: 1,
      }
    }

    function link(atoms: DisplayAtom[], a: number, b: number): Bond {
      return { a, b, length: Math.hypot(...atoms[a].cart.map((c, k) => c - atoms[b].cart[k])) }
    }

    function tally(poly: ReturnType<typeof findPolyhedra>): Record<string, number> {
      const out: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        out[k] = (out[k] ?? 0) + 1
      }
      return out
    }

    it('drops metal neighbours from an otherwise valid polyhedron', () => {
      const atoms = [
        atom(0, 'Mg', [0, 0, 0]),
        atom(1, 'O', [2, 0, 0]),
        atom(2, 'O', [-2, 0, 0]),
        atom(3, 'O', [0, 2, 0]),
        atom(4, 'O', [0, -2, 0]),
        atom(5, 'Mg', [2.5, 2.5, 0]),
        atom(6, 'Mg', [-2.5, -2.5, 0]),
      ]
      const bonds: Bond[] = [1, 2, 3, 4, 5, 6].map((n) => ({
        a: 0,
        b: n,
        length: Math.hypot(...atoms[n].cart),
      }))
      const poly = findPolyhedra(atoms, bonds)
      expect(poly.length).toBe(1)
      expect(poly[0].vertices.length).toBe(4)
      for (const v of poly[0].vertices) expect(elementAt(atoms, v)).toBe('O')
    })

    it('yields no polyhedron when fewer than four ligands remain, even if metal neighbours reach four', () => {
      const atoms = [
        atom(0, 'Mg', [0, 0, 0]),
        atom(1, 'O', [2, 0, 0]),
        atom(2, 'O', [-2, 0, 0]),
        atom(3, 'O', [0, 2, 0]),
        atom(4, 'Mg', [2.5, 2.5, 0]),
      ]
      const bonds: Bond[] = [1, 2, 3, 4].map((n) => ({
        a: 0,
        b: n,
        length: Math.hypot(...atoms[n].cart),
      }))
      expect(findPolyhedra(atoms, bonds)).toEqual([])
    })

    it('keeps sulfide sulfur a ligand of a metal centre, as pyrite requires', () => {
      // FeS6 octahedron whose sulfide S also forms an S–S dumbbell, the pyrite
      // topology. Sulfide S has one anion neighbour, far below a tetrahedron.
      const atoms = [
        atom(0, 'Fe', [0, 0, 0]),
        atom(1, 'S', [2, 0, 0], 1),
        atom(2, 'S', [-2, 0, 0], 1),
        atom(3, 'S', [0, 2, 0], 1),
        atom(4, 'S', [0, -2, 0], 1),
        atom(5, 'S', [0, 0, 2], 1),
        atom(6, 'S', [0, 0, -2], 1),
        atom(7, 'S', [2, 0, 2], 1),
      ]
      const bonds: Bond[] = [1, 2, 3, 4, 5, 6].map((n) => link(atoms, 0, n))
      bonds.push(link(atoms, 1, 7))
      expect(tally(findPolyhedra(atoms, bonds))).toStrictEqual({ Fe6: 1 })
    })

    it('keeps both environments when one element occupies two bonding roles', () => {
      // Sulfide S (site 1, no anion neighbours) ligates Fe; sulfate S (site 2,
      // four O) is its own centre. An element-wide rule would delete FeS6.
      const atoms = [
        atom(0, 'Fe', [0, 0, 0]),
        atom(1, 'S', [2, 0, 0], 1),
        atom(2, 'S', [-2, 0, 0], 1),
        atom(3, 'S', [0, 2, 0], 1),
        atom(4, 'S', [0, -2, 0], 1),
        atom(5, 'S', [0, 0, 2], 1),
        atom(6, 'S', [0, 0, -2], 1),
        atom(7, 'S', [8, 0, 0], 2),
        atom(8, 'O', [9.5, 0, 0], 3),
        atom(9, 'O', [6.5, 0, 0], 3),
        atom(10, 'O', [8, 1.5, 0], 3),
        atom(11, 'O', [8, -1.5, 0], 3),
      ]
      const bonds: Bond[] = [1, 2, 3, 4, 5, 6].map((n) => link(atoms, 0, n))
      for (const n of [8, 9, 10, 11]) bonds.push(link(atoms, 7, n))
      expect(tally(findPolyhedra(atoms, bonds))).toStrictEqual({ Fe6: 1, S4: 1 })
    })
  })

  describe('oxyanion groups — gypsum (COD 2300258)', () => {
    const gypsum = parseCif(
      readFileSync(join(__dirname, '__fixtures__/cif/gypsum-2300258.cif'), 'utf8'),
      'gypsum fixture',
    ).structure!

    function coreOf(n: [number, number, number]) {
      const sc = buildSupercell(gypsum.atoms, gypsum.lattice, n, true)
      const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
      const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
      return { sc, poly }
    }

    function elementAtVertex(sc: ReturnType<typeof buildSupercell>, v: Vec3): string {
      const hit = sc.atoms.find(
        (a) => Math.hypot(a.cart[0] - v[0], a.cart[1] - v[1], a.cart[2] - v[2]) < 1e-9,
      )
      if (!hit) throw new Error('polyhedron vertex matches no atom in the supercell')
      return hit.element
    }

    function distances(poly: ReturnType<typeof findPolyhedra>, element: string): number[] {
      return poly
        .filter((p) => p.element === element)
        .flatMap((p) =>
          p.vertices.map((v) => Math.hypot(v[0] - p.center[0], v[1] - p.center[1], v[2] - p.center[2])),
        )
        .sort((a, b) => a - b)
    }

    it('gives CaO8, not CaS2O8: four core Ca centres with eight oxygen ligands', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      const ca = poly.filter((p) => p.element === 'Ca')
      expect(ca.length).toBe(4)
      for (const p of ca) {
        expect(p.vertices.length).toBe(8)
        for (const v of p.vertices) expect(elementAtVertex(sc, v)).toBe('O')
      }
      // Published Ca–O: 2.3571(34), 2.380(4), 2.5468(22), 2.5622(27).
      const d = distances(poly, 'Ca')
      expect(d.length).toBe(32)
      expect(Math.min(...d)).toBeGreaterThanOrEqual(2.35)
      expect(Math.max(...d)).toBeLessThanOrEqual(2.57)
    })

    it('represents each sulfate group as an SO4 tetrahedron', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      const s = poly.filter((p) => p.element === 'S')
      expect(s.length).toBe(4)
      for (const p of s) {
        expect(p.vertices.length).toBe(4)
        for (const v of p.vertices) expect(elementAtVertex(sc, v)).toBe('O')
      }
      // Published S–O3 1.474(4) and S–O4 1.473(4).
      const d = distances(poly, 'S')
      expect(d.length).toBe(16)
      expect(Math.min(...d)).toBeGreaterThanOrEqual(1.47)
      expect(Math.max(...d)).toBeLessThanOrEqual(1.48)
    })

    it('emits exactly CaO8 ×4 and SO4 ×4 and nothing else', () => {
      const { poly } = coreOf([1, 1, 1])
      const tally: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        tally[k] = (tally[k] ?? 0) + 1
      }
      expect(tally).toStrictEqual({ Ca8: 4, S4: 4 })
    })

    it('never makes hydrogen a centre or a ligand', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      expect(sc.atoms.filter((a) => a.element === 'H' && !a.boundary).length).toBe(16)
      expect(poly.some((p) => p.element === 'H')).toBe(false)
      for (const p of poly) {
        for (const v of p.vertices) expect(elementAtVertex(sc, v)).not.toBe('H')
      }
    })

    it('keeps Ca–S contacts in the bond list while excluding them from Ca ligands', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      const caS = sc.bonds.filter((b) => {
        const pair = [sc.atoms[b.a].element, sc.atoms[b.b].element].sort().join('')
        return pair === 'CaS'
      })
      // The published Ca–S2 distance is 3.14350(8), inside the 3.5125 Å cutoff.
      expect(caS.length).toBeGreaterThan(0)
      for (const b of caS) expect(b.length).toBeGreaterThan(3.1)
      for (const p of poly.filter((x) => x.element === 'Ca')) {
        for (const v of p.vertices) expect(elementAtVertex(sc, v)).not.toBe('S')
      }
    })

    it('scales to 108 CaO8 and 108 SO4 in the 3×3×3 supercell', () => {
      const { sc, poly } = coreOf([3, 3, 3])
      expect(sc.atoms.filter((a) => !a.boundary).length).toBe(48 * 27)
      const tally: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        tally[k] = (tally[k] ?? 0) + 1
        for (const v of p.vertices) expect(elementAtVertex(sc, v)).toBe('O')
      }
      expect(tally).toStrictEqual({ Ca8: 4 * 27, S4: 4 * 27 })
    })
  })

  describe('sulfide dumbbells — pyrite (McDougall et al. 2022)', () => {
    const pyrite = buildPyriteRecord()

    function coreOf(n: [number, number, number], complete = true) {
      const sc = buildSupercell(pyrite.structure.atoms, pyrite.structure.lattice, n, complete)
      const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
      const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
      return { sc, poly }
    }

    function tallyOf(poly: ReturnType<typeof findPolyhedra>): Record<string, number> {
      const out: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        out[k] = (out[k] ?? 0) + 1
      }
      return out
    }

    function vertexKey(v: Vec3): string {
      return v.map((x) => x.toFixed(6)).join(',')
    }

    it('emits exactly FeS6 ×4 in the 1×1×1 core and no sulfur centre', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      expect(tallyOf(poly)).toStrictEqual({ Fe6: 4 })
      for (const p of poly) {
        expect(p.element).toBe('Fe')
        expect(p.vertices.length).toBe(6)
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('S')
      }
    })

    it('keeps every Fe–S ligand distance at the published 2.2658 Å', () => {
      const { poly } = coreOf([1, 1, 1])
      const d = poly.flatMap((p) =>
        p.vertices.map((v) => Math.hypot(v[0] - p.center[0], v[1] - p.center[1], v[2] - p.center[2])),
      )
      expect(d.length).toBe(24)
      for (const x of d) expect(x).toBeCloseTo(2.2658, 3)
    })

    it('keeps the S–S dumbbell in the bond list without making sulfur a centre', () => {
      const { sc, poly } = coreOf([1, 1, 1])
      const ss = sc.bonds.filter(
        (b) => sc.atoms[b.a].element === 'S' && sc.atoms[b.b].element === 'S',
      )
      expect(ss.length).toBe(7)
      for (const b of ss) expect(b.length).toBeCloseTo(2.1529, 3)
      // Each S has three Fe neighbours and one S neighbour: only one is an anion,
      // far below MIN_COORDINATION, so the general rule already excludes it.
      expect(poly.some((p) => p.element === 'S')).toBe(false)
      expect(sc.bonds.some((b) => sc.atoms[b.a].element === 'Fe' && sc.atoms[b.b].element === 'Fe')).toBe(false)
    })

    it('shares corners only: every FeS6 pair shares at most one vertex', () => {
      const { poly } = coreOf([1, 1, 1])
      const sets = poly.map((p) => new Set(p.vertices.map(vertexKey)))
      const histogram: Record<number, number> = {}
      for (let i = 0; i < sets.length; i++) {
        for (let j = i + 1; j < sets.length; j++) {
          let shared = 0
          for (const k of sets[i]) if (sets[j].has(k)) shared++
          expect(shared).toBeLessThanOrEqual(1)
          histogram[shared] = (histogram[shared] ?? 0) + 1
        }
      }
      expect(histogram).toStrictEqual({ 1: 6 })
    })

    it('leaves the FeS6 octahedron trigonally distorted, not regular', () => {
      const { sc } = coreOf([1, 1, 1])
      const sFeS = geometryStats(sc.atoms, sc.bonds).angleStats.find((a) => a.label === 'S–Fe–S')!
      expect(sFeS.min).toBeCloseTo(85.685, 2)
      expect(sFeS.max).toBeCloseTo(180, 6)
      expect(sFeS.min).not.toBeCloseTo(90, 1)
    })

    it('scales to exactly FeS6 ×108 in the 3×3×3 core', () => {
      const { sc, poly } = coreOf([3, 3, 3])
      expect(sc.atoms.filter((a) => !a.boundary).length).toBe(12 * 27)
      expect(tallyOf(poly)).toStrictEqual({ Fe6: 108 })
      for (const p of poly) {
        expect(p.element).toBe('Fe')
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('S')
      }
    })

    it('shows no polyhedron at 1×1×1 when complete surfaces are disabled', () => {
      // Documented viewer behaviour, not a defect: every coordination shell of
      // the single cell is truncated, so no centre keeps four anion ligands.
      const { sc, poly } = coreOf([1, 1, 1], false)
      expect(sc.atoms.length).toBe(12)
      expect(poly.length).toBe(0)
      expect(findPolyhedra(sc.atoms, sc.bonds).length).toBe(0)
    })
  })

  describe('bond rendering and supercell geometry are untouched', () => {
    it('keeps atom, core and bond counts for all seven bundled minerals at 1×1×1', () => {
      const expected: [MineralRecord, number, number, number][] = [
        [buildQuartzRecord(), 18, 9, 17],
        [buildHaliteRecord(), 44, 8, 78],
        [buildCalciteRecord(), 80, 30, 109],
        [buildBerylRecord(), 102, 58, 134],
        [buildRutileRecord(), 29, 6, 38],
        [buildGypsumRecord(), 84, 48, 103],
        [buildPyriteRecord(), 39, 12, 46],
      ]
      for (const [record, atoms, core, bonds] of expected) {
        const sc = buildSupercell(record.structure.atoms, record.structure.lattice, [1, 1, 1], true)
        expect(sc.atoms.length, `${record.id} atoms`).toBe(atoms)
        expect(sc.atoms.filter((a) => !a.boundary).length, `${record.id} core`).toBe(core)
        expect(sc.bonds.length, `${record.id} bonds`).toBe(bonds)
      }
    })

    it('keeps the Beryl 3×3×3 supercell size, bond count and geometry stats', () => {
      const beryl = buildBerylRecord()
      const sc = buildSupercell(beryl.structure.atoms, beryl.structure.lattice, [3, 3, 3], true)
      expect(sc.atoms.length).toBe(1962)
      expect(sc.atoms.filter((a) => !a.boundary).length).toBe(58 * 27)
      expect(sc.bonds.length).toBe(3150)
      const stats = geometryStats(sc.atoms, sc.bonds)
      expect(stats.bondStats.find((b) => b.pair === 'Al–Be')!.count).toBeGreaterThan(0)
      expect(stats.angleStats.find((a) => a.label === 'O–Si–O')!.mean).toBeGreaterThan(105)
    })

    it('keeps every core cation environment correct at 3×3×3', () => {
      const beryl = buildBerylRecord()
      const sc = buildSupercell(beryl.structure.atoms, beryl.structure.lattice, [3, 3, 3], true)
      const coreKeys = new Set(sc.atoms.filter((a) => !a.boundary).map((a) => a.key))
      const poly = findPolyhedra(sc.atoms, sc.bonds).filter((p) => coreKeys.has(p.centerKey))
      const tally: Record<string, number> = {}
      for (const p of poly) {
        const k = `${p.element}${p.vertices.length}`
        tally[k] = (tally[k] ?? 0) + 1
        for (const v of p.vertices) expect(elementAt(sc.atoms, v)).toBe('O')
      }
      expect(tally).toStrictEqual({ Be4: 6 * 27, Al6: 4 * 27, Si4: 12 * 27 })
    })
  })
})