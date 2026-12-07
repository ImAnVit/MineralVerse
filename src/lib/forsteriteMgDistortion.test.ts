import { describe, expect, it } from 'vitest'
import { buildForsteriteRecord } from '../data/library'
import type { StructureData } from '../types/mineral'
import { distortionAnalysis } from './polyhedral'
import { evaluateForsteriteMgDistortion } from './forsteriteMgDistortion'

type Vec3 = [number, number, number]

const A = 40
const FRACT: Vec3 = [0, 0, 0]

function fractAt(centre: Vec3, offset: Vec3): Vec3 {
  return [
    (centre[0] + offset[0]) / A,
    (centre[1] + offset[1]) / A,
    (centre[2] + offset[2]) / A,
  ]
}

// Mg1 is a trigonal prism (six ligands, no unique octahedral topology); Mg2 is
// a regular octahedron. Both sit far apart in a P1 cell with no other contacts.
function prismAndOctahedronStructure(): StructureData {
  const h = Math.sqrt(3)
  const mg1Centre: Vec3 = [10, 10, 10]
  const mg2Centre: Vec3 = [30, 30, 30]
  const prism: Vec3[] = [
    [2, 0, 1],
    [-1, h, 1],
    [-1, -h, 1],
    [2, 0, -1],
    [-1, h, -1],
    [-1, -h, -1],
  ]
  const octahedron: Vec3[] = [
    [2, 0, 0],
    [-2, 0, 0],
    [0, 2, 0],
    [0, -2, 0],
    [0, 0, 2],
    [0, 0, -2],
  ]
  const siteDefs = [
    { label: 'Mg1', element: 'Mg', fract: fractAt(mg1Centre, FRACT) },
    ...prism.map((offset, i) => ({
      label: `O${i + 1}`,
      element: 'O',
      fract: fractAt(mg1Centre, offset),
    })),
    { label: 'Mg2', element: 'Mg', fract: fractAt(mg2Centre, FRACT) },
    ...octahedron.map((offset, i) => ({
      label: `O${i + 7}`,
      element: 'O',
      fract: fractAt(mg2Centre, offset),
    })),
  ]
  const sites = siteDefs.map((site) => ({
    ...site,
    occupancy: 1,
    multiplicity: 1,
    wyckoff: null,
    uij: null,
  }))
  const atoms = sites.map((site, id) => ({
    id,
    element: site.element,
    label: site.label,
    fract: site.fract,
    siteIndex: id,
    occupancy: 1,
  }))
  return {
    lattice: { a: A, b: A, c: A, alpha: 90, beta: 90, gamma: 90 },
    volume: A ** 3,
    z: 1,
    spaceGroupName: 'P 1',
    spaceGroupNumber: 1,
    crystalSystem: 'triclinic',
    symmetryOperations: ['x,y,z'],
    sites,
    atoms,
    densityDiffraction: null,
    densityMeasured: null,
    conditions: null,
    provenance: { kind: 'calculated', source: 'synthetic Mg-site fixture' },
    rawCif: '',
    validation: { errors: [], warnings: [], info: [] },
  }
}

function withoutSite(structure: StructureData, label: string): StructureData {
  return {
    ...structure,
    atoms: structure.atoms.filter((atom) => atom.label !== label),
  }
}

describe('evaluateForsteriteMgDistortion — bundled forsterite', () => {
  const record = buildForsteriteRecord()
  const result = evaluateForsteriteMgDistortion(record.structure)

  it('retrieves exactly the two inequivalent Mg sites from the bundled structure', () => {
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    expect(result.mg1.label).toBe('Mg1')
    expect(result.mg1.element).toBe('Mg')
    expect(result.mg1.multiplicity).toBe(4)
    expect(result.mg2.label).toBe('Mg2')
    expect(result.mg2.element).toBe('Mg')
    expect(result.mg2.multiplicity).toBe(4)
  })

  it('treats both Mg sites as supported CN 6 octahedra with six O ligands', () => {
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    for (const site of [result.mg1, result.mg2]) {
      expect(site.kind).toBe('octahedral')
      expect(site.coordination).toBe(6)
      expect(site.ligands).toEqual([{ element: 'O', count: 6 }])
      expect(site.angleCount).toBe(12)
    }
    expect(result.mg1.meanBondLength).toBeCloseTo(2.0949, 4)
    expect(result.mg2.meanBondLength).toBeCloseTo(2.1327, 4)
  })

  it('reproduces the P1.19 engine outputs used as regression references', () => {
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    const analysis = distortionAnalysis(record.structure)
    for (const [label, site] of [
      ['Mg1', result.mg1],
      ['Mg2', result.mg2],
    ] as const) {
      const engine = analysis.sites.find((candidate) => candidate.label === label)!.result
      if (!engine.supported) throw new Error(`${label} unsupported in engine`)
      expect(site.bondLengthDistortion).toBe(engine.metrics.bondLengthDistortion)
      expect(site.quadraticElongation).toBe(engine.metrics.quadraticElongation)
      expect(site.angularVariance).toBe(engine.metrics.angularVariance)
    }

    // Values are computed, not entered: the displayed figures must match the
    // regression references to display precision.
    expect(result.mg1.bondLengthDistortion).toBeCloseTo(1.1767, 4)
    expect(result.mg1.quadraticElongation).toBeCloseTo(1.027187, 6)
    expect(result.mg1.angularVariance).toBeCloseTo(96.305, 3)
    expect(result.mg2.bondLengthDistortion).toBeCloseTo(3.3257, 4)
    expect(result.mg2.quadraticElongation).toBeCloseTo(1.026306, 6)
    expect(result.mg2.angularVariance).toBeCloseTo(90.572, 3)
  })

  it('states a direction of difference for every metric', () => {
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    expect(result.comparisons.map((comparison) => comparison.id)).toEqual([
      'bondLengthDistortion',
      'quadraticElongation',
      'angularVariance',
    ])
    const byId = Object.fromEntries(result.comparisons.map((c) => [c.id, c]))
    expect(byId.bondLengthDistortion.moreDistorted).toBe('Mg2')
    expect(byId.quadraticElongation.moreDistorted).toBe('Mg1')
    expect(byId.angularVariance.moreDistorted).toBe('Mg1')
    for (const comparison of result.comparisons) {
      expect(comparison.difference).toBeCloseTo(comparison.mg2 - comparison.mg1, 12)
    }
  })

  it('reports the disagreement instead of ranking the sites or forming a composite', () => {
    if (result.status !== 'evaluable') throw new Error(`not evaluable: ${result.reason}`)
    expect(result.unanimous).toBe(false)
    expect(result.conclusion).toContain('do not produce a unanimous ranking')
    expect(result.conclusion).toMatch(/no composite score/i)
    expect(result.comparisons).toHaveLength(3)
    expect('score' in result).toBe(false)
  })
})

describe('evaluateForsteriteMgDistortion — refusal to conclude', () => {
  it('cannot conclude when the Mg1 site is missing', () => {
    const result = evaluateForsteriteMgDistortion(
      withoutSite(buildForsteriteRecord().structure, 'Mg1'),
    )
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('Mg1')
    expect(result.conclusion.toLowerCase()).toContain('not evaluable')
    expect(result.conclusion).not.toMatch(/more distorted/i)
  })

  it('cannot conclude when the Mg1 site is not a supported octahedron', () => {
    const result = evaluateForsteriteMgDistortion(prismAndOctahedronStructure())
    expect(result.status).toBe('not-evaluable')
    if (result.status !== 'not-evaluable') throw new Error('unreachable')
    expect(result.reason).toContain('Mg1')
    expect(result.conclusion).not.toMatch(/more distorted/i)
  })
})