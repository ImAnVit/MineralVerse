import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CoordinationShell } from './environment'
import { buildBerylRecord, buildGrossularRecord } from '../data/library'
import {
  BERYL_GROSSULAR_ALO6_LIMITATIONS,
  BERYL_GROSSULAR_ALO6_METRICS,
  BERYL_GROSSULAR_ALO6_REGISTRATION,
  BERYL_GROSSULAR_ALO6_TOLERANCES,
  classifyAlMetricContrast,
  classifyOverallContrast,
  evaluateBerylGrossularAlo6Contrast,
  type AlMetricContrast,
} from './berylGrossularAlo6Contrast'

const shellMock = vi.hoisted(() => ({
  transform: null as null | ((shells: CoordinationShell[], supercell: [number, number, number]) => void),
}))

vi.mock('./environment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./environment')>()
  return {
    ...actual,
    coordinationShells: (...args: Parameters<typeof actual.coordinationShells>) => {
      const shells = actual.coordinationShells(...args)
      shellMock.transform?.(shells, args[1])
      return shells
    },
  }
})

afterEach(() => { shellMock.transform = null })

function inputs() {
  return [buildBerylRecord(), buildGrossularRecord()]
}

async function result() {
  const value = await evaluateBerylGrossularAlo6Contrast(inputs())
  if (value.status !== 'evaluable') throw new Error(value.reason)
  return value
}

function contrast(id: AlMetricContrast['id'], difference: number): AlMetricContrast {
  return classifyAlMetricContrast(id, 0, difference)
}

describe('registered beryl–grossular AlO6 contrast', () => {
  it('freezes the two accepted structures, hashes and conditions', () => {
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION.map((item) => item.id)).toEqual(['beryl', 'grossular'])
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION.map((item) => [item.codId, item.amcsdId, item.sha256])).toEqual([
      ['9001018', '0001040', 'e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c'],
      ['9000439', '0000450', '8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8'],
    ])
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION[0].temperature).toBe('Not reported')
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION[0].pressure).toBe('100 kPa')
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION[1].temperature).toBe('298.15 K')
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION[1].pressure).toBe('Not reported')
    expect(BERYL_GROSSULAR_ALO6_REGISTRATION.every(Object.isFrozen)).toBe(true)
  })

  it('evaluates exactly one AlO6 site per structure with all supporting geometry', async () => {
    const value = await result()
    expect(value.status).toBe('evaluable')
    expect(value.samples.map((sample) => sample.id)).toEqual(['beryl', 'grossular'])
    expect(value.samples.map((sample) => [sample.siteIndex, sample.multiplicity])).toEqual([[1, 4], [1, 16]])
    for (const sample of value.samples) {
      expect(sample.hashVerified).toBe(true)
      expect(sample.validation.status).toBe('pass')
      expect(sample.element).toBe('Al')
      expect(sample.polyhedron).toBe('AlO6')
      expect(sample.coordination).toBe(6)
      expect(sample.bonds).toHaveLength(6)
      expect(sample.angles).toHaveLength(12)
      expect(sample.transPairs).toHaveLength(3)
      expect(sample.shellVolume).toBeGreaterThan(0)
      expect(sample.metrics.referenceDistance).toBeCloseTo(Math.cbrt(3 * sample.shellVolume / 4), 12)
      expect(sample.bondStatistics.mean).toBeCloseTo(sample.metrics.meanBondLength, 12)
      expect(sample.bondStatistics.min).toBe(Math.min(...sample.bonds.map((bond) => bond.length)))
      expect(sample.bondStatistics.max).toBe(Math.max(...sample.bonds.map((bond) => bond.length)))
      expect(sample.bondStatistics.range).toBeCloseTo(sample.bondStatistics.max - sample.bondStatistics.min, 12)
      expect(sample.periodicInvariance.status).toBe('verified')
      expect(sample.periodicInvariance.supercells).toEqual(['1×1×1', '2×2×2'])
      expect(Object.values(sample.periodicInvariance.maximumAbsoluteDifferences).every(Number.isFinite)).toBe(true)
      const lengths = sample.bonds.map((bond) => bond.length)
      const mean = lengths.reduce((sum, length) => sum + length, 0) / 6
      expect(sample.metrics.bondLengthDistortion).toBeCloseTo(100 * lengths.reduce((sum, length) => sum + Math.abs(length - mean), 0) / (6 * mean), 12)
      expect(sample.metrics.quadraticElongation).toBeCloseTo(lengths.reduce((sum, length) => sum + (length / sample.metrics.referenceDistance!) ** 2, 0) / 6, 12)
      expect(sample.metrics.angularVariance).toBeCloseTo(sample.angles.reduce((sum, angle) => sum + (angle.degrees - 90) ** 2, 0) / 11, 12)
      expect(new Set(sample.bonds.map((bond) => JSON.stringify(bond.relativeOffset))).size).toBe(6)
    }
    expect(value.periodicInvariance.status).toBe('verified')
    expect(value.periodicInvariance.maximumAbsoluteDifferences.contrastAngularVarianceDegreesSquared).toBe(0)
    expect(value.periodicInvariance.maximumAbsoluteDifferences.contrastBaurPercent).toBe(0)
    expect(value.periodicInvariance.maximumAbsoluteDifferences.contrastQuadraticElongation).toBe(0)
    expect(value.conclusion).toMatch(/^(descriptive-contrast|numerical-tie|mixed-outcome)$/)
  })

  it('reports primary σ² first and grossular minus beryl contrasts separately', async () => {
    const value = await result()
    expect(BERYL_GROSSULAR_ALO6_METRICS.map((metric) => [metric.id, metric.role])).toEqual([
      ['angularVariance', 'primary'], ['bondLengthDistortion', 'secondary'], ['quadraticElongation', 'secondary'],
    ])
    expect(value.metrics.map((metric) => metric.id)).toEqual(['angularVariance', 'bondLengthDistortion', 'quadraticElongation'])
    value.metrics.forEach((metric) => {
      const beryl = value.samples[0].metrics[metric.id]
      const grossular = value.samples[1].metrics[metric.id]
      expect(metric.berylValue).toBe(beryl)
      expect(metric.grossularValue).toBe(grossular)
      expect(metric.difference).toBe(grossular - beryl)
    })
    expect(value.interpretation).toContain('descriptive')
    expect('score' in value).toBe(false)
  })

  it('applies tolerance-aware ties and preserves mixed rankings without a composite score', () => {
    const sigmaTolerance = BERYL_GROSSULAR_ALO6_TOLERANCES.angularVariance
    expect(classifyAlMetricContrast('angularVariance', 2, 2 + sigmaTolerance)).toMatchObject({ ordering: 'tie', withinTolerance: true })
    expect(classifyAlMetricContrast('angularVariance', 2, 2 + sigmaTolerance * 2)).toMatchObject({ ordering: 'grossular', withinTolerance: false })
    expect(classifyAlMetricContrast('angularVariance', 2 + sigmaTolerance * 2, 2)).toMatchObject({ ordering: 'beryl', withinTolerance: false })
    expect(classifyAlMetricContrast('bondLengthDistortion', Number.NaN, 1)).toMatchObject({ ordering: 'not-evaluable', withinTolerance: false })
    expect(classifyAlMetricContrast('angularVariance', -Number.MAX_VALUE, Number.MAX_VALUE)).toMatchObject({ ordering: 'not-evaluable', withinTolerance: false })
    expect(classifyOverallContrast([
      contrast('angularVariance', 1), contrast('bondLengthDistortion', -1), contrast('quadraticElongation', 0.5),
    ])).toBe('mixed-outcome')
    expect(classifyOverallContrast([
      contrast('angularVariance', 0), contrast('bondLengthDistortion', 0), contrast('quadraticElongation', 0),
    ])).toBe('numerical-tie')
    expect(classifyOverallContrast([
      contrast('angularVariance', 1), contrast('bondLengthDistortion', 2), contrast('quadraticElongation', 0),
    ])).toBe('descriptive-contrast')
    expect(classifyOverallContrast([
      contrast('angularVariance', 1), contrast('bondLengthDistortion', Number.NaN), contrast('quadraticElongation', 0),
    ])).toBe('not-evaluable')
  })

  it('withholds all contrasts when either frozen source is altered', async () => {
    const records = inputs()
    records[1] = { ...records[1], structure: { ...records[1].structure, rawCif: `${records[1].structure.rawCif}\n# altered\n` } }
    const value = await evaluateBerylGrossularAlo6Contrast(records)
    expect(value.status).toBe('not-evaluable')
    expect(value.conclusion).toBe('not-evaluable')
    expect(value.metrics).toEqual([])
    expect(value.samples).toEqual([])
    expect(value.reason).toContain('grossular')
    expect(value.reason).toContain('hash')
  })

  it('rejects missing, duplicate and extra records rather than analysing a partial comparison', async () => {
    const records = inputs()
    for (const value of [
      await evaluateBerylGrossularAlo6Contrast([records[0]]),
      await evaluateBerylGrossularAlo6Contrast([...records, records[0]]),
      await evaluateBerylGrossularAlo6Contrast([...records, buildBerylRecord()]),
    ]) {
      expect(value.status).toBe('not-evaluable')
      expect(value.conclusion).toBe('not-evaluable')
      expect(value.metrics).toEqual([])
    }
  })

  it('reparses verified raw CIFs so cached caller mutations cannot alter the result', async () => {
    const expected = await result()
    const records = inputs()
    records[0].structure.sites[1].fract[0] = 0.1
    records[0].structure.lattice.a *= 2
    const value = await evaluateBerylGrossularAlo6Contrast(records)
    expect(value.status).toBe('evaluable')
    expect(value.samples).toEqual(expected.samples)
    expect(value.metrics).toEqual(expected.metrics)
  })

  it.each([
    ['a non-oxygen ligand', (shells: CoordinationShell[]) => { shells.find((shell) => shell.element === 'Al')!.ligands[0].element = 'S' }, /six oxygen ligands/],
    ['a five-coordinate shell', (shells: CoordinationShell[]) => { shells.find((shell) => shell.element === 'Al')!.ligands.pop() }, /six oxygen ligands/],
    ['an over-cutoff contact', (shells: CoordinationShell[]) => { shells.find((shell) => shell.element === 'Al')!.ligands[0].distance = 3 }, /cutoff/],
    ['degenerate octahedral geometry', (shells: CoordinationShell[]) => { for (const ligand of shells.find((shell) => shell.element === 'Al')!.ligands) ligand.cart = [0, 0, 0] }, /unique octahedral topology/],
    ['a centre outside the ligand polyhedron', (shells: CoordinationShell[]) => { shells.find((shell) => shell.element === 'Al')!.centre = [100, 100, 100] }, /unique octahedral topology/],
    ['a trigonal-prism rather than octahedral topology', (shells: CoordinationShell[]) => {
      const shell = shells.find((candidate) => candidate.element === 'Al')!
      const radius = shell.ligands[0].distance
      for (let layer = 0; layer < 2; layer++) for (let vertex = 0; vertex < 3; vertex++) {
        const angle = (vertex / 3) * Math.PI * 2
        shell.ligands[layer * 3 + vertex].cart = [
          shell.centre[0] + radius * Math.cos(angle),
          shell.centre[1] + radius * Math.sin(angle),
          shell.centre[2] + (layer === 0 ? -1 : 1),
        ]
      }
    }, /unique octahedral topology/],
    ['a changed periodic ligand identity', (shells: CoordinationShell[], supercell) => {
      if (supercell[0] === 2) shells.find((shell) => shell.element === 'Al')!.ligands[0].siteIndex += 1
    }, /Periodic trans-pair identity changed/],
    ['a periodic bond-length discrepancy beyond tolerance', (shells: CoordinationShell[], supercell) => {
      if (supercell[0] === 2) shells.find((shell) => shell.element === 'Al')!.ligands[0].distance += 2e-9
    }, /Periodic .* exceeds frozen reproducibility tolerances/],
  ] as const)('withholds metrics for %s', async (_name, transform, detail) => {
    shellMock.transform = transform
    const value = await evaluateBerylGrossularAlo6Contrast(inputs())
    expect(value.status).toBe('not-evaluable')
    expect(value.conclusion).toBe('not-evaluable')
    expect(value.samples).toEqual([])
    expect(value.metrics).toEqual([])
    expect(value.reason).toMatch(detail)
  })

  it('rejects opposing sub-tolerance drifts that change the cross-mineral periodic contrast', async () => {
    shellMock.transform = (shells, supercell) => {
      if (supercell[0] !== 2) return
      const shell = shells.find((candidate) => candidate.element === 'Al')!
      const mean = shell.ligands.reduce((sum, ligand) => sum + ligand.distance, 0) / shell.ligands.length
      if (mean < 1.91) {
        const shifts = shell.ligands.map((ligand) => -Math.sign(ligand.distance - mean) * 1e-10)
        const correction = shifts.reduce((sum, shift) => sum + shift, 0) / shifts.length
        shell.ligands.forEach((ligand, index) => { ligand.distance += shifts[index] - correction })
      } else {
        for (let index = 0; index < 3; index++) shell.ligands[index].distance -= 1.8e-10
        for (let index = 3; index < 6; index++) shell.ligands[index].distance += 1.8e-10
      }
    }
    const value = await evaluateBerylGrossularAlo6Contrast(inputs())
    expect(value.status).toBe('not-evaluable')
    expect(value.conclusion).toBe('not-evaluable')
    expect(value.samples).toEqual([])
    expect(value.metrics).toEqual([])
    expect(value.reason).toMatch(/Periodic grossular-minus-beryl contrasts/)
  })

  it('discloses provenance, condition and missing-covariance limitations', () => {
    expect(BERYL_GROSSULAR_ALO6_LIMITATIONS).toEqual(expect.arrayContaining([
      expect.stringContaining('one crystallographic Al site'),
      expect.stringContaining('not independent observations'),
      expect.stringContaining('covariance'),
      expect.stringContaining('statistical significance'),
      expect.stringContaining('causal'),
      expect.stringContaining('universal'),
      expect.stringContaining('conditions'),
    ]))
  })
})
