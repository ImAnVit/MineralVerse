import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CoordinationShell } from './environment'
import referenceCif from '../data/forsterite.cif?raw'
import pfoCif from '../data/forsterite-pfo.cif?raw'
import rfoCif from '../data/forsterite-rfo.cif?raw'
import {
  FORSTERITE_REPLICATION_DETERMINATIONS,
  FORSTERITE_REPLICATION_INPUTS,
  FORSTERITE_REPLICATION_LIMITATIONS,
  FORSTERITE_REPLICATION_METRICS,
  evaluateForsteriteMgReplication,
  registeredMetricOutcome,
  type ForsteriteReplicationInput,
} from './forsteriteMgReplication'

const INPUTS: ForsteriteReplicationInput[] = [
  { id: 'reference', rawCif: referenceCif },
  { id: 'pfo', rawCif: pfoCif },
  { id: 'rfo', rawCif: rfoCif },
]

const shellMock = vi.hoisted(() => ({
  transform: null as null | ((shells: CoordinationShell[]) => void),
}))

vi.mock('./environment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./environment')>()
  return {
    ...actual,
    coordinationShells: (...args: Parameters<typeof actual.coordinationShells>) => {
      const shells = actual.coordinationShells(...args)
      shellMock.transform?.(shells)
      return shells
    },
  }
})

afterEach(() => {
  shellMock.transform = null
})

async function result() {
  return evaluateForsteriteMgReplication(INPUTS)
}

describe('registered forsterite Mg1/Mg2 replication', () => {
  it('freezes exactly the reference, PFO and RFO with the accepted hashes', () => {
    expect(FORSTERITE_REPLICATION_DETERMINATIONS.map((item) => item.id)).toEqual([
      'reference', 'pfo', 'rfo',
    ])
    expect(FORSTERITE_REPLICATION_DETERMINATIONS.map((item) => [item.codId, item.sha256])).toEqual([
      ['9000319', '550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd'],
      ['1572968', '6e42f9b34a974b35fc1ea90a5a224f5fb1efbb3cb3dce3daa8488cef32d74151'],
      ['1572969', '3b4bd2cb7ea445b606eed750e6ab67cde94a764a83682b12436b74420013d9cc'],
    ])
  })

  it('prevents mutation of the frozen registrations, inputs and metric definitions', () => {
    for (const value of [
      ...FORSTERITE_REPLICATION_DETERMINATIONS,
      ...FORSTERITE_REPLICATION_INPUTS,
      ...FORSTERITE_REPLICATION_METRICS,
    ]) {
      expect(Object.isFrozen(value)).toBe(true)
    }
    expect(() => {
      (FORSTERITE_REPLICATION_DETERMINATIONS[0] as { sha256: string }).sha256 = '0'.repeat(64)
    }).toThrow(TypeError)
    expect(() => {
      (FORSTERITE_REPLICATION_METRICS[0] as { expected: string }).expected = 'Mg1'
    }).toThrow(TypeError)
  })

  it('rejects extra unregistered inputs without analysing the frozen set', async () => {
    const value = await evaluateForsteriteMgReplication([
      ...INPUTS,
      { id: 'cfo', rawCif: pfoCif } as unknown as ForsteriteReplicationInput,
    ])
    expect(value.overall).toBe('not-supported')
    expect(value.determinations).toHaveLength(3)
    for (const determination of value.determinations) {
      expect(determination.overall).toBe('not-evaluable')
      expect(determination.metrics).toEqual([])
      expect(determination.reason).toContain('Unregistered determination')
      expect(determination.reason).toContain('cfo')
    }
  })

  it('supports point-estimate replication only when all three determinations pass and reproduce every ranking', async () => {
    const value = await result()
    expect(value.overall).toBe('supported')
    expect(value.determinations.map((item) => item.id)).toEqual(['reference', 'pfo', 'rfo'])
    for (const determination of value.determinations) {
      expect(determination.hashVerified).toBe(true)
      expect(determination.validation.status).toBe('pass')
      expect(determination.overall).toBe('reproduced')
      expect(determination.metrics.map((metric) => metric.outcome)).toEqual([
        'reproduced', 'reproduced', 'reproduced',
      ])
      expect(determination.metrics.map((metric) => metric.observed)).toEqual(['Mg2', 'Mg1', 'Mg1'])
      expect(determination.sites?.mg1.bonds).toHaveLength(6)
      expect(determination.sites?.mg2.bonds).toHaveLength(6)
      expect(determination.sites?.mg1.angles).toHaveLength(12)
      expect(determination.sites?.mg2.angles).toHaveLength(12)
      expect(determination.sites?.mg1.coordination).toBe(6)
      expect(determination.sites?.mg2.coordination).toBe(6)
      expect(determination.sites?.mg1.oxygenOnly).toBe(true)
      expect(determination.sites?.mg2.oxygenOnly).toBe(true)
    }
  })

  it('reproduces the accepted reference values and independently evaluated PFO/RFO values', async () => {
    const value = await result()
    const expected = {
      reference: [
        [1.1767022732463877, 3.3257229362635123],
        [1.027186643321888, 1.026305554060587],
        [96.30492413922353, 90.57170916567343],
      ],
      pfo: [
        [1.124731049414523, 3.061003150430206],
        [1.0315209911370793, 1.0279552584727902],
        [110.95717610840994, 97.21632807561281],
      ],
      rfo: [
        [1.0535000203164682, 3.0938334931437197],
        [1.0306754706084564, 1.0279195699744352],
        [108.3665908662163, 96.87901347354469],
      ],
    }
    for (const determination of value.determinations) {
      determination.metrics.forEach((metric, index) => {
        expect(metric.mg1).toBeCloseTo(expected[determination.id][index][0], 10)
        expect(metric.mg2).toBeCloseTo(expected[determination.id][index][1], 10)
      })
    }
  })

  it('records all structural gates, including site stabilizers and the Si–O sanity gate', async () => {
    const value = await result()
    for (const determination of value.determinations) {
      expect(determination.validation.checks.map((check) => check.id)).toEqual([
        'hash', 'parse', 'space-group', 'site-correspondence', 'mg-coordination',
        'octahedral-topology', 'si-o-gate',
      ])
      expect(determination.validation.checks.every((check) => check.passed)).toBe(true)
      expect(determination.sites?.mg1.stabilizers).toHaveLength(2)
      expect(determination.sites?.mg2.stabilizers).toHaveLength(2)
      expect(determination.minSiOAngstrom).toBeGreaterThanOrEqual(1.55)
      expect(determination.minSiOAngstrom).toBeLessThanOrEqual(1.85)
    }
  })

  it('marks a tampered determination not evaluable and does not support overall replication', async () => {
    const value = await evaluateForsteriteMgReplication(INPUTS.map((input) =>
      input.id === 'pfo' ? { ...input, rawCif: `${input.rawCif}\n# tampered\n` } : input,
    ))
    const pfo = value.determinations.find((item) => item.id === 'pfo')!
    expect(pfo.hashVerified).toBe(false)
    expect(pfo.validation.status).toBe('fail')
    expect(pfo.overall).toBe('not-evaluable')
    expect(pfo.metrics).toEqual([])
    expect(value.overall).toBe('not-supported')
  })

  it('marks a missing registered determination not evaluable', async () => {
    const value = await evaluateForsteriteMgReplication(INPUTS.filter((input) => input.id !== 'rfo'))
    const rfo = value.determinations.find((item) => item.id === 'rfo')!
    expect(rfo.overall).toBe('not-evaluable')
    expect(rfo.reason).toContain('missing')
    expect(value.overall).toBe('not-supported')
  })

  it('marks a duplicate registered determination not evaluable', async () => {
    const value = await evaluateForsteriteMgReplication([...INPUTS, INPUTS[1]])
    const pfo = value.determinations.find((item) => item.id === 'pfo')!
    expect(pfo.overall).toBe('not-evaluable')
    expect(pfo.reason).toContain('duplicated')
    expect(pfo.metrics).toEqual([])
    expect(value.overall).toBe('not-supported')
  })

  it('applies the registered metric ordering independently without a composite score', () => {
    const definitions = valueDefinitions()
    expect(definitions).toHaveLength(3)
    expect(registeredMetricOutcome(definitions[0], 1, 3).outcome).toBe('reproduced')
    expect(registeredMetricOutcome(definitions[0], 3, 1).outcome).toBe('not-reproduced')
    expect(registeredMetricOutcome(definitions[1], 2, 1).outcome).toBe('reproduced')
    expect(registeredMetricOutcome(definitions[2], 2, 1).outcome).toBe('reproduced')
    expect(registeredMetricOutcome(definitions[0], 2, 2)).toMatchObject({ observed: 'tie', outcome: 'not-reproduced' })
    expect(registeredMetricOutcome(definitions[0], Number.NaN, 1)).toMatchObject({ observed: 'tie', outcome: 'not-evaluable' })
    expect(registeredMetricOutcome(definitions[0], 1, Number.POSITIVE_INFINITY)).toMatchObject({ observed: 'tie', outcome: 'not-evaluable' })
  })

  it.each([
    ['a non-oxygen Mg ligand', (shells: CoordinationShell[]) => {
      shells.find((shell) => shell.label === 'Mg1')!.ligands[0].element = 'S'
    }, 'mg-coordination', /six oxygen ligands/],
    ['a five-coordinate Mg shell', (shells: CoordinationShell[]) => {
      shells.find((shell) => shell.label === 'Mg1')!.ligands.pop()
    }, 'mg-coordination', /six oxygen ligands/],
    ['an Mg–O contact beyond the cutoff', (shells: CoordinationShell[]) => {
      shells.find((shell) => shell.label === 'Mg1')!.ligands[0].distance = 3
    }, 'mg-coordination', /beyond the frozen 2\.5875 Å cutoff/],
    ['an ambiguous octahedral topology', (shells: CoordinationShell[]) => {
      const ligands = shells.find((shell) => shell.label === 'Mg1')!.ligands
      for (const ligand of ligands) ligand.cart = [0, 0, 0]
    }, 'octahedral-topology', /unique octahedral topology/],
    ['an Si–O distance outside the gate', (shells: CoordinationShell[]) => {
      shells.find((shell) => shell.element === 'Si')!.ligands[0].distance = 1.4
    }, 'si-o-gate', /outside the frozen 1\.55–1\.85 Å gate/],
    ['a non-finite Si–O distance', (shells: CoordinationShell[]) => {
      shells.find((shell) => shell.element === 'Si')!.ligands[0].distance = Number.NaN
    }, 'si-o-gate', /non-finite/],
  ] as const)('withholds metrics for %s', async (_name, transform, checkId, detail) => {
    shellMock.transform = transform
    const value = await result()
    expect(value.overall).toBe('not-supported')
    for (const determination of value.determinations) {
      expect(determination.overall).toBe('not-evaluable')
      expect(determination.metrics).toEqual([])
      expect(determination.sites).toBeNull()
      expect(determination.validation.status).toBe('fail')
      expect(determination.validation.checks.find((check) => check.id === checkId)).toMatchObject({ passed: false })
      expect(determination.reason).toMatch(detail)
    }
  })

  it('discloses every registered limitation', () => {
    expect(FORSTERITE_REPLICATION_LIMITATIONS).toEqual(expect.arrayContaining([
      expect.stringContaining('two independently synthesised'),
      expect.stringContaining('one 2024 study'),
      expect.stringContaining('covariance'),
      expect.stringContaining('statistical significance'),
      expect.stringContaining('not uncertainty-aware ranking stability'),
      expect.stringContaining('causal or universal'),
    ]))
  })
})

function valueDefinitions() {
  return [
    { id: 'bondLengthDistortion' as const, label: 'Baur distortion Δ', symbol: 'Δ', unit: '%', decimals: 6, expected: 'Mg2' as const },
    { id: 'quadraticElongation' as const, label: 'Quadratic elongation λ', symbol: 'λ', unit: '', decimals: 9, expected: 'Mg1' as const },
    { id: 'angularVariance' as const, label: 'Angle variance σ²', symbol: 'σ²', unit: '°²', decimals: 6, expected: 'Mg1' as const },
  ]
}
