import { describe, expect, it } from 'vitest'
import {
  BUNDLED_QUARTZ_CIF,
  buildBerylRecord,
  buildCalciteRecord,
  buildForsteriteRecord,
  buildGrossularRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
  recordFromCif,
} from '../data/library'
import type { StructureData } from '../types/mineral'
import type { CoordinationShell } from './environment'
import { distortionAnalysis, polyhedralDistortion, type PolyhedralResult } from './polyhedral'

type Vec3 = [number, number, number]

function shellOf(
  centre: Vec3,
  ligands: [string, Vec3][],
  isOxyanionCenter = false,
): CoordinationShell {
  return {
    siteIndex: 0,
    label: 'X',
    element: 'X',
    multiplicity: 1,
    centre,
    isCation: true,
    isOxyanionCenter,
    ligands: ligands.map(([element, cart], i) => ({
      siteIndex: i + 1,
      element,
      cart,
      distance: Math.hypot(cart[0] - centre[0], cart[1] - centre[1], cart[2] - centre[2]),
    })),
  }
}

function metrics(result: PolyhedralResult) {
  if (!result.supported) throw new Error(`expected support, got: ${result.reason}`)
  return result.metrics
}

function siteByLabel(analysis: ReturnType<typeof distortionAnalysis>, label: string) {
  const site = analysis.sites.find((s) => s.label === label)
  if (!site) throw new Error(`No site "${label}"`)
  return site
}

const TETRA: [string, Vec3][] = [
  ['O', [1, 1, 1]],
  ['O', [1, -1, -1]],
  ['O', [-1, 1, -1]],
  ['O', [-1, -1, 1]],
]

describe('polyhedralDistortion — analytic polyhedra', () => {
  it('reports exact regularity for a regular tetrahedron', () => {
    const r = metrics(polyhedralDistortion(shellOf([0, 0, 0], TETRA)))
    expect(r.kind).toBe('tetrahedral')
    expect(r.coordination).toBe(4)
    expect(r.meanBondLength).toBeCloseTo(Math.sqrt(3), 12)
    expect(r.bondLengthDistortion).toBeCloseTo(0, 12)
    expect(r.quadraticElongation!).toBeCloseTo(1, 12)
    // θ₀ is frozen at 109.4712°, 4 dp, so an exact tetrahedron leaves ~5e-10 °².
    expect(r.angularVariance).toBeCloseTo(0, 8)
    expect(r.angleCount).toBe(6)
    expect(r.angleMin).toBeCloseTo(109.4712, 4)
    expect(r.angleMax).toBeCloseTo(109.4712, 4)
  })

  it('reports exact regularity for a regular octahedron', () => {
    const oct: [string, Vec3][] = [
      ['O', [1, 0, 0]],
      ['O', [-1, 0, 0]],
      ['O', [0, 1, 0]],
      ['O', [0, -1, 0]],
      ['O', [0, 0, 1]],
      ['O', [0, 0, -1]],
    ]
    const r = metrics(polyhedralDistortion(shellOf([0, 0, 0], oct)))
    expect(r.kind).toBe('octahedral')
    expect(r.coordination).toBe(6)
    expect(r.bondLengthDistortion).toBeCloseTo(0, 12)
    expect(r.quadraticElongation!).toBeCloseTo(1, 12)
    expect(r.angularVariance).toBeCloseTo(0, 9)
    expect(r.angleCount).toBe(12)
    expect(r.angleMin).toBeCloseTo(90, 9)
    expect(r.angleMax).toBeCloseTo(90, 9)
  })

  it('derives tetragonal elongation from the same-volume reference', () => {
    const a = 1
    const c = 1.2
    const oct: [string, Vec3][] = [
      ['O', [a, 0, 0]],
      ['O', [-a, 0, 0]],
      ['O', [0, a, 0]],
      ['O', [0, -a, 0]],
      ['O', [0, 0, c]],
      ['O', [0, 0, -c]],
    ]
    const r = metrics(polyhedralDistortion(shellOf([0, 0, 0], oct)))
    const l0 = Math.cbrt(a * a * c)
    const lbar = (4 * a + 2 * c) / 6
    const expectedDelta = (100 / 6) * ((4 * Math.abs(a - lbar) + 2 * Math.abs(c - lbar)) / lbar)
    const expectedLambda = (4 * (a / l0) ** 2 + 2 * (c / l0) ** 2) / 6
    expect(r.bondLengthDistortion).toBeCloseTo(expectedDelta, 10)
    expect(r.quadraticElongation!).toBeCloseTo(expectedLambda, 10)
    expect(r.angularVariance).toBeCloseTo(0, 9)
    expect(r.quadraticElongation!).toBeGreaterThan(1)
  })

  it('handles a tetrahedron with one stretched bond', () => {
    const t = 1.1
    const verts: [string, Vec3][] = TETRA.map(([el, v], i): [string, Vec3] => {
      const cart: Vec3 = i === 0 ? [v[0] * t, v[1] * t, v[2] * t] : v
      return [el, cart]
    })
    const r = metrics(polyhedralDistortion(shellOf([0, 0, 0], verts)))
    const R = Math.sqrt(3)
    const volume = 8 / 3 + 0.2
    const l0 = Math.cbrt((9 * Math.sqrt(3) * volume) / 8)
    const lbar = (R * (t + 3)) / 4
    const expectedDelta = (100 / 4) * ((Math.abs(t * R - lbar) + 3 * Math.abs(R - lbar)) / lbar)
    const expectedLambda = ((t * R / l0) ** 2 + 3 * (R / l0) ** 2) / 4
    expect(r.bondLengthDistortion).toBeCloseTo(expectedDelta, 10)
    expect(r.quadraticElongation!).toBeCloseTo(expectedLambda, 10)
    expect(r.angularVariance).toBeCloseTo(0, 8)
  })

  it('computes a separately labelled trigonal deviation for an oxyanion centre', () => {
    const r = metrics(
      polyhedralDistortion(
        shellOf(
          [0, 0, 0],
          [
            ['O', [1, 0, 0]],
            ['O', [-0.5, Math.sqrt(3) / 2, 0]],
            ['O', [-0.5, -Math.sqrt(3) / 2, 0]],
          ],
          true,
        ),
      ),
    )
    expect(r.kind).toBe('trigonal-oxyanion')
    expect(r.coordination).toBe(3)
    expect(r.bondLengthDistortion).toBeCloseTo(0, 12)
    expect(r.quadraticElongation).toBeNull()
    expect(r.angleCount).toBe(3)
    expect(r.angleMin).toBeCloseTo(120, 9)
    expect(r.angularVariance).toBeCloseTo(0, 9)
  })

  it('uses the octahedral topology to exclude trans angles from the variance', () => {
    const q: Vec3 = [0.2, 0, -1]
    const oct: [string, Vec3][] = [
      ['O', [1, 0, 0]],
      ['O', [0, 1, 0]],
      ['O', [-1, 0, 0]],
      ['O', [0, -1, 0]],
      ['O', [0, 0, 1]],
      ['O', q],
    ]
    const r = metrics(polyhedralDistortion(shellOf([0, 0, 0], oct)))
    const tilt = (Math.acos(0.2 / Math.sqrt(1.04)) * 180) / Math.PI
    const expectedVariance = (2 * (tilt - 90) ** 2) / 11
    const qd = Math.sqrt(1.04)
    const lbar = (5 + qd) / 6
    const expectedDelta = (100 / 6) * ((5 * Math.abs(1 - lbar) + Math.abs(qd - lbar)) / lbar)
    expect(r.angleCount).toBe(12)
    expect(r.angleMin).toBeCloseTo(tilt, 6)
    expect(r.angleMax).toBeCloseTo(180 - tilt, 6)
    expect(r.angularVariance).toBeCloseTo(expectedVariance, 6)
    expect(r.bondLengthDistortion).toBeCloseTo(expectedDelta, 9)
    expect(r.quadraticElongation!).toBeCloseTo((5 + 1.04) / 6, 9)
  })
})

describe('polyhedralDistortion — explicit unsupported results', () => {
  it('refuses a CN 3 shell that is not an oxyanion centre', () => {
    const r = polyhedralDistortion(
      shellOf([0, 0, 0], [
        ['O', [1, 0, 0]],
        ['O', [-0.5, Math.sqrt(3) / 2, 0]],
        ['O', [-0.5, -Math.sqrt(3) / 2, 0]],
      ]),
    )
    expect(r.supported).toBe(false)
    if (r.supported) throw new Error('unreachable')
    expect(r.coordination).toBe(3)
    expect(r.reason).toMatch(/oxyanion/i)
  })

  it('refuses CN 5 and CN 8 with the coordination number in the reason', () => {
    const five = polyhedralDistortion(
      shellOf([0, 0, 0], [
        ['O', [1, 0, 0]],
        ['O', [-1, 0, 0]],
        ['O', [0, 1, 0]],
        ['O', [0, -1, 0]],
        ['O', [0, 0, 1]],
      ]),
    )
    expect(five.supported).toBe(false)
    if (!five.supported) expect(five.reason).toContain('CN 5')
    const eight = polyhedralDistortion(
      shellOf([0, 0, 0], [
        ['O', [1, 1, 1]], ['O', [1, 1, -1]], ['O', [1, -1, 1]], ['O', [1, -1, -1]],
        ['O', [-1, 1, 1]], ['O', [-1, 1, -1]], ['O', [-1, -1, 1]], ['O', [-1, -1, -1]],
      ]),
    )
    expect(eight.supported).toBe(false)
    if (!eight.supported) expect(eight.reason).toContain('CN 8')
  })

  it('refuses coplanar tetrahedral ligands', () => {
    const r = polyhedralDistortion(
      shellOf([0, 0, 0], [
        ['O', [1, 1, 0]],
        ['O', [1, -1, 0]],
        ['O', [-1, 1, 0]],
        ['O', [-1, -1, 0]],
      ]),
    )
    expect(r.supported).toBe(false)
    if (!r.supported) expect(r.reason).toMatch(/coplanar/i)
  })

  it('refuses a centre outside the ligand tetrahedron', () => {
    const r = polyhedralDistortion(shellOf([10, 0, 0], TETRA))
    expect(r.supported).toBe(false)
    if (!r.supported) expect(r.reason).toMatch(/outside/i)
  })

  it('refuses a six-ligand shell without octahedral topology', () => {
    const prism: [string, Vec3][] = [
      ['O', [1, 0, 1]],
      ['O', [-0.5, Math.sqrt(3) / 2, 1]],
      ['O', [-0.5, -Math.sqrt(3) / 2, 1]],
      ['O', [1, 0, -1]],
      ['O', [-0.5, Math.sqrt(3) / 2, -1]],
      ['O', [-0.5, -Math.sqrt(3) / 2, -1]],
    ]
    const r = polyhedralDistortion(shellOf([0, 0, 0], prism))
    expect(r.supported).toBe(false)
    if (!r.supported) expect(r.reason).toMatch(/octahedral/i)
  })
})

describe('distortionAnalysis — bundled minerals', () => {
  it('reports every crystallographic site once, in site order', () => {
    for (const record of [
      buildQuartzRecord(),
      buildHaliteRecord(),
      buildCalciteRecord(),
      buildBerylRecord(),
      buildRutileRecord(),
      buildGypsumRecord(),
      buildPyriteRecord(),
      buildForsteriteRecord(),
      buildGrossularRecord(),
    ]) {
      const analysis = distortionAnalysis(record.structure)
      expect(analysis.valueClass).toBe('calculated')
      expect(analysis.sites.length).toBe(record.structure.sites.length)
      const indexes = analysis.sites.map((s) => s.siteIndex)
      expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
      expect(new Set(indexes).size).toBe(indexes.length)
    }
  })

  it('gives exact null distortion for the rock-salt octahedra', () => {
    const analysis = distortionAnalysis(buildHaliteRecord().structure)
    for (const label of ['Na', 'Cl']) {
      const r = metrics(siteByLabel(analysis, label).result)
      expect(r.kind).toBe('octahedral')
      expect(r.bondLengthDistortion).toBeCloseTo(0, 9)
      expect(r.quadraticElongation!).toBeCloseTo(1, 9)
      expect(r.angularVariance).toBeCloseTo(0, 9)
    }
  })

  it('separates radial from angular distortion at the pyrite Fe site', () => {
    const analysis = distortionAnalysis(buildPyriteRecord().structure)
    const r = metrics(siteByLabel(analysis, 'Fe1').result)
    expect(r.kind).toBe('octahedral')
    expect(r.bondLengthDistortion).toBeCloseTo(0, 9)
    // Equal bonds but a trigonally compressed S₆ octahedron: the same-volume
    // regular reference is shorter than the mean bond, so λ > 1.
    expect(r.quadraticElongation!).toBeGreaterThan(1)
    expect(r.angularVariance).toBeGreaterThan(10)
    expect(r.angleCount).toBe(12)
  })

  it('analyses the tetrahedral silicates and octahedral cations', () => {
    const expected: [ReturnType<typeof buildQuartzRecord>, string, string][] = [
      [buildQuartzRecord(), 'Si', 'tetrahedral'],
      [buildBerylRecord(), 'Be', 'tetrahedral'],
      [buildBerylRecord(), 'Al', 'octahedral'],
      [buildBerylRecord(), 'Si', 'tetrahedral'],
      [buildForsteriteRecord(), 'Mg1', 'octahedral'],
      [buildForsteriteRecord(), 'Mg2', 'octahedral'],
      [buildForsteriteRecord(), 'Si', 'tetrahedral'],
      [buildGrossularRecord(), 'Al', 'octahedral'],
      [buildGrossularRecord(), 'Si', 'tetrahedral'],
      [buildRutileRecord(), 'Ti', 'octahedral'],
      [buildGypsumRecord(), 'S2', 'tetrahedral'],
      [buildCalciteRecord(), 'Ca', 'octahedral'],
    ]
    for (const [record, label, kind] of expected) {
      const r = metrics(siteByLabel(distortionAnalysis(record.structure), label).result)
      expect(r.kind, `${record.id} ${label}`).toBe(kind)
      expect(Number.isFinite(r.bondLengthDistortion)).toBe(true)
      expect(r.bondLengthDistortion).toBeGreaterThanOrEqual(0)
      expect(r.angularVariance).toBeGreaterThanOrEqual(0)
    }
  })

  it('reports the carbonate centre as a trigonal oxyanion group', () => {
    const r = metrics(siteByLabel(distortionAnalysis(buildCalciteRecord().structure), 'C').result)
    expect(r.kind).toBe('trigonal-oxyanion')
    expect(r.quadraticElongation).toBeNull()
    expect(r.angleCount).toBe(3)
  })

  it('keeps every unsupported site visible with a reason', () => {
    const grossular = distortionAnalysis(buildGrossularRecord().structure)
    const ca = siteByLabel(grossular, 'Ca').result
    expect(ca.supported).toBe(false)
    if (!ca.supported) expect(ca.reason).toContain('CN 8')

    const gypsum = siteByLabel(distortionAnalysis(buildGypsumRecord().structure), 'CA1').result
    expect(gypsum.supported).toBe(false)
    if (!gypsum.supported) expect(gypsum.reason).toContain('CN 8')

    const oxygen = siteByLabel(distortionAnalysis(buildCalciteRecord().structure), 'O').result
    expect(oxygen.supported).toBe(false)
    if (!oxygen.supported) expect(oxygen.reason).toMatch(/oxyanion/i)
  })

  it('is deterministic and independent of atom ordering', () => {
    const record = buildForsteriteRecord()
    const first = distortionAnalysis(record.structure)
    expect(distortionAnalysis(record.structure)).toEqual(first)

    const reordered: StructureData = {
      ...record.structure,
      atoms: [...record.structure.atoms].reverse(),
    }
    const second = distortionAnalysis(reordered)
    expect(second.sites.length).toBe(first.sites.length)
    for (let i = 0; i < first.sites.length; i++) {
      expect(second.sites[i].siteIndex).toBe(first.sites[i].siteIndex)
      const a = first.sites[i].result
      const b = second.sites[i].result
      expect(a.supported).toBe(b.supported)
      if (a.supported && b.supported) {
        expect(b.metrics.bondLengthDistortion).toBeCloseTo(a.metrics.bondLengthDistortion, 10)
        expect(b.metrics.quadraticElongation!).toBeCloseTo(a.metrics.quadraticElongation!, 10)
        expect(b.metrics.angularVariance).toBeCloseTo(a.metrics.angularVariance, 8)
      }
    }
  })

  it('returns identical core metrics at 1×1×1 and 2×2×2', () => {
    for (const record of [buildQuartzRecord(), buildPyriteRecord(), buildForsteriteRecord()]) {
      const one = distortionAnalysis(record.structure, { supercell: [1, 1, 1] })
      const two = distortionAnalysis(record.structure, { supercell: [2, 2, 2] })
      expect(two.sites.map((s) => [s.siteIndex, s.label, s.element, s.multiplicity])).toEqual(
        one.sites.map((s) => [s.siteIndex, s.label, s.element, s.multiplicity]),
      )
      for (let i = 0; i < one.sites.length; i++) {
        const a = one.sites[i].result
        const b = two.sites[i].result
        expect(b.supported).toBe(a.supported)
        if (a.supported && b.supported) {
          expect(b.metrics.kind).toBe(a.metrics.kind)
          expect(b.metrics.coordination).toBe(a.metrics.coordination)
          expect(b.metrics.bondLengthDistortion).toBeCloseTo(a.metrics.bondLengthDistortion, 12)
          expect(b.metrics.quadraticElongation!).toBeCloseTo(a.metrics.quadraticElongation!, 12)
          expect(b.metrics.angularVariance).toBeCloseTo(a.metrics.angularVariance, 10)
        } else if (!a.supported && !b.supported) {
          expect(b.reason).toBe(a.reason)
        }
      }
    }
  })

  it('works identically for a CIF-imported record', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    expect(imported.record).not.toBeNull()
    expect(distortionAnalysis(imported.record!.structure)).toEqual(
      distortionAnalysis(buildQuartzRecord().structure),
    )
  })
})

describe('distortionAnalysis — boundary treatment', () => {
  function tetraStructure(): StructureData {
    const d = 0.06
    const dirs: Vec3[] = [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ]
    const sites = [
      { label: 'Si', element: 'Si', fract: [0.5, 0.5, 0.5] as Vec3, occupancy: 1, multiplicity: 1, wyckoff: null, uij: null },
      ...dirs.map((v, i) => ({
        label: `O${i + 1}`,
        element: 'O',
        fract: [0.5 + d * v[0], 0.5 + d * v[1], 0.5 + d * v[2]] as Vec3,
        occupancy: 1,
        multiplicity: 1,
        wyckoff: null,
        uij: null,
      })),
    ]
    const atoms = sites.map((site, id) => ({
      id,
      element: site.element,
      label: site.label,
      fract: site.fract,
      siteIndex: id,
      occupancy: 1,
    }))
    return {
      lattice: { a: 20, b: 20, c: 20, alpha: 90, beta: 90, gamma: 90 },
      volume: 8000,
      z: 1,
      spaceGroupName: 'P 1',
      spaceGroupNumber: 1,
      crystalSystem: 'cubic',
      symmetryOperations: ['x,y,z'],
      sites,
      atoms,
      densityDiffraction: null,
      densityMeasured: null,
      conditions: null,
      provenance: { kind: 'calculated', source: 'synthetic tetrahedron fixture' },
      rawCif: '',
      validation: { errors: [], warnings: [], info: [] },
    }
  }

  it('gives identical metrics with and without the periodic surface shell', () => {
    const structure = tetraStructure()
    const withShell = distortionAnalysis(structure, { completeSurface: true })
    const withoutShell = distortionAnalysis(structure, { completeSurface: false })
    expect(withShell.sites).toEqual(withoutShell.sites)
    const r = metrics(withShell.sites[0].result)
    expect(r.kind).toBe('tetrahedral')
    expect(r.bondLengthDistortion).toBeCloseTo(0, 9)
    expect(r.quadraticElongation!).toBeCloseTo(1, 9)
    expect(r.angularVariance).toBeCloseTo(0, 8)
  })
})