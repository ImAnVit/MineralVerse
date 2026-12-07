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
import type { MineralRecord, StructureData } from '../types/mineral'
import {
  BRIDGING_VERDICT_THRESHOLD,
  analyseSilicateStructure,
  evaluateBridgingContrast,
  silicateTetrahedra,
  type SilicateResult,
  type SilicateTetrahedron,
} from './silicate'

function analyse(record: MineralRecord, supercell?: [number, number, number]): SilicateResult {
  return silicateTetrahedra(record.structure, supercell)
}

function sole(record: MineralRecord): SilicateTetrahedron {
  const result = analyse(record)
  expect(result.tetrahedra).toHaveLength(1)
  return result.tetrahedra[0]
}

function lengths(tetrahedron: SilicateTetrahedron): number[] {
  return tetrahedron.bonds.map((b) => b.length)
}

function labels(tetrahedron: SilicateTetrahedron): string[] {
  return tetrahedron.bonds.map((b) => b.ligandLabel)
}

describe('silicateTetrahedra — output contract', () => {
  it('marks the result calculated and discloses the fixed geometric criterion', () => {
    const result = analyse(buildBerylRecord())
    expect(result.valueClass).toBe('calculated')
    expect(result.supercell).toContain('1×1×1')
    expect(result.bondCriterion).toContain('1.25')
    expect(result.bondCriterion).toContain('0.4')
  })

  it('states that the method is geometric and that deposited geometry is the input', () => {
    const result = analyse(buildQuartzRecord())
    expect(result.method).toMatch(/geometric/i)
    expect(result.method).toMatch(/not a bond-order/i)
    expect(result.method).toMatch(/bond-valence/i)
    expect(result.method).toMatch(/deposited coordinates/i)
  })
})

describe('silicateTetrahedra — exact bond geometry', () => {
  it('reproduces the four quartz Si–O distances', () => {
    const si = sole(buildQuartzRecord())
    expect(lengths(si)).toHaveLength(4)
    expect(lengths(si)[0]).toBeCloseTo(1.6046, 4)
    expect(lengths(si)[1]).toBeCloseTo(1.6046, 4)
    expect(lengths(si)[2]).toBeCloseTo(1.6137, 4)
    expect(lengths(si)[3]).toBeCloseTo(1.6137, 4)
    expect(si.mean).toBeCloseTo(1.6091, 4)
    expect(si.min).toBeCloseTo(1.6046, 4)
    expect(si.max).toBeCloseTo(1.6137, 4)
  })

  it('reproduces the four beryl Si–O distances with both distinct O sites', () => {
    const si = sole(buildBerylRecord())
    expect(lengths(si)).toHaveLength(4)
    expect(labels(si)).toEqual(['O1', 'O1', 'O2', 'O2'])
    expect(lengths(si)[0]).toBeCloseTo(1.5941, 4)
    expect(lengths(si)[1]).toBeCloseTo(1.5953, 4)
    expect(lengths(si)[2]).toBeCloseTo(1.6188, 4)
    expect(lengths(si)[3]).toBeCloseTo(1.6188, 4)
    expect(si.mean).toBeCloseTo(1.6068, 4)
  })

  it('reproduces the four forsterite Si–O distances and keeps O2 distinct from O3', () => {
    const si = sole(buildForsteriteRecord())
    expect(lengths(si)).toHaveLength(4)
    expect(labels(si)).toEqual(['O1', 'O2', 'O3', 'O3'])
    expect(lengths(si)[0]).toBeCloseTo(1.6149, 4)
    expect(lengths(si)[1]).toBeCloseTo(1.6530, 4)
    expect(lengths(si)[2]).toBeCloseTo(1.6353, 4)
    expect(lengths(si)[3]).toBeCloseTo(1.6353, 4)
    expect(si.mean).toBeCloseTo(1.6346, 4)
    expect(si.min).toBeCloseTo(1.6149, 4)
    expect(si.max).toBeCloseTo(1.6530, 4)
  })

  it('reproduces the four symmetry-equivalent grossular Si–O distances', () => {
    const si = sole(buildGrossularRecord())
    expect(lengths(si)).toHaveLength(4)
    for (const length of lengths(si)) expect(length).toBeCloseTo(1.6469, 4)
    expect(si.mean).toBeCloseTo(1.6469, 4)
    expect(si.min).toBeCloseTo(1.6469, 4)
    expect(si.max).toBeCloseTo(1.6469, 4)
  })
})

describe('silicateTetrahedra — bridging classification', () => {
  it('classifies every quartz Si–O bond as Si-bridging', () => {
    const si = sole(buildQuartzRecord())
    expect(si.bonds.map((b) => b.siBridging)).toEqual([true, true, true, true])
    expect(si.bridgingCount).toBe(4)
    expect(si.nonBridgingCount).toBe(0)
  })

  it('separates the two bridging and two non-bridging bonds in beryl', () => {
    const si = sole(buildBerylRecord())
    expect(si.bonds.map((b) => b.siBridging)).toEqual([true, true, false, false])
    expect(si.bridgingCount).toBe(2)
    expect(si.nonBridgingCount).toBe(2)
    expect(si.bridgingMean).toBeCloseTo(1.5947, 4)
    expect(si.bridgingMin).toBeCloseTo(1.5941, 4)
    expect(si.bridgingMax).toBeCloseTo(1.5953, 4)
    expect(si.nonBridgingMean).toBeCloseTo(1.6188, 4)
    expect(si.nonBridgingMin).toBeCloseTo(1.6188, 4)
    expect(si.nonBridgingMax).toBeCloseTo(1.6188, 4)
  })

  it('classifies every forsterite Si–O bond as non-bridging', () => {
    const si = sole(buildForsteriteRecord())
    expect(si.bonds.map((b) => b.siBridging)).toEqual([false, false, false, false])
    expect(si.bridgingCount).toBe(0)
    expect(si.nonBridgingCount).toBe(4)
    expect(si.bridgingMean).toBeNull()
    expect(si.nonBridgingMean).toBeCloseTo(1.6346, 4)
    expect(si.nonBridgingMin).toBeCloseTo(1.6149, 4)
    expect(si.nonBridgingMax).toBeCloseTo(1.6530, 4)
  })

  it('classifies every grossular Si–O bond as non-bridging', () => {
    const si = sole(buildGrossularRecord())
    expect(si.bonds.map((b) => b.siBridging)).toEqual([false, false, false, false])
    expect(si.bridgingCount).toBe(0)
    expect(si.nonBridgingCount).toBe(4)
    expect(si.bridgingMean).toBeNull()
    expect(si.nonBridgingMean).toBeCloseTo(1.6469, 4)
  })

  it('does not under-count quartz bridging at the periodic boundary', () => {
    // In the core cell each O1 copy reaches only some of its Si neighbours, so a
    // per-copy count would call only one of the four bonds bridging. The site-level
    // maximum over displayed copies must call all four bridging.
    const si = sole(buildQuartzRecord())
    expect(si.bridgingCount).toBe(4)
    const ligandSites = new Set(si.bonds.map((b) => b.ligandLabel))
    expect(ligandSites).toEqual(new Set(['O']))
  })
})

describe('silicateTetrahedra — site identity', () => {
  it('keeps the reported site label, element and multiplicity for each mineral', () => {
    const records = [buildQuartzRecord(), buildBerylRecord(), buildForsteriteRecord(), buildGrossularRecord()]
    expect(records.map((r) => {
      const si = sole(r)
      return [si.label, si.element, si.multiplicity]
    })).toEqual([
      ['Si', 'Si', 3],
      ['Si', 'Si', 12],
      ['Si', 'Si', 4],
      ['Si', 'Si', 24],
    ])
  })
})

describe('silicateTetrahedra — determinism and periodic handling', () => {
  it('returns byte-identical results across repeated calls', () => {
    const record = buildBerylRecord()
    expect(analyse(record)).toEqual(analyse(record))
  })

  it('returns identical core tetrahedra for a 1×1×1 and a 2×2×2 core', () => {
    for (const record of [buildQuartzRecord(), buildBerylRecord(), buildForsteriteRecord(), buildGrossularRecord()]) {
      expect(analyse(record, [2, 2, 2]).tetrahedra).toEqual(analyse(record, [1, 1, 1]).tetrahedra)
    }
  })

  it('produces the same tetrahedron for bundled and imported quartz', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    expect(imported.record).not.toBeNull()
    expect(analyse(imported.record!).tetrahedra).toEqual(analyse(buildQuartzRecord()).tetrahedra)
  })
})

describe('silicateTetrahedra — non-silicate exclusion', () => {
  it('returns no tetrahedra for halite, calcite, rutile and pyrite', () => {
    for (const record of [buildHaliteRecord(), buildCalciteRecord(), buildRutileRecord(), buildPyriteRecord()]) {
      expect(analyse(record).tetrahedra).toEqual([])
    }
  })

  it('does not misclassify the gypsum sulfate group as a silicate tetrahedron', () => {
    expect(analyse(buildGypsumRecord()).tetrahedra).toEqual([])
  })
})

function syntheticStructure(
  sites: { label: string; element: string; fract: [number, number, number] }[],
  a = 20,
): StructureData {
  return {
    lattice: { a, b: a, c: a, alpha: 90, beta: 90, gamma: 90 },
    volume: a ** 3,
    z: null,
    spaceGroupName: 'P 1',
    spaceGroupNumber: 1,
    crystalSystem: 'triclinic',
    symmetryOperations: ['x,y,z'],
    sites: sites.map((s) => ({
      label: s.label,
      element: s.element,
      fract: s.fract,
      occupancy: 1,
      multiplicity: 1,
      wyckoff: '1a',
      uij: null,
    })),
    atoms: sites.map((s, i) => ({
      id: i,
      element: s.element,
      label: s.label,
      fract: s.fract,
      siteIndex: i,
      occupancy: 1,
    })),
    densityDiffraction: null,
    densityMeasured: null,
    conditions: null,
    provenance: { kind: 'experimental', source: 'synthetic test fixture' },
    rawCif: '',
    validation: { errors: [], warnings: [], info: [] },
  }
}

const D = 0.08 // 1.6 Å in a 20 Å cubic cell

function tetrahedralCluster(): { label: string; element: string; fract: [number, number, number] }[] {
  return [
    { label: 'Si', element: 'Si', fract: [0.5, 0.5, 0.5] },
    { label: 'O1', element: 'O', fract: [0.5 - D, 0.5, 0.5] },
    { label: 'O2', element: 'O', fract: [0.5 + D, 0.5, 0.5] },
    { label: 'O3', element: 'O', fract: [0.5, 0.5 - D, 0.5] },
    { label: 'O4', element: 'O', fract: [0.5, 0.5 + D, 0.5] },
  ]
}

describe('analyseSilicateStructure — imported structure usability', () => {
  it('analyses an imported silicate with valid SiO4 tetrahedra', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    expect(imported.record).not.toBeNull()
    const analysis = analyseSilicateStructure(imported.record!.structure)
    expect(analysis.status).toBe('analysable')
    expect(analysis.siSiteCount).toBe(1)
    expect(analysis.issues).toEqual([])
    expect(analysis.tetrahedra).toEqual(analyse(buildQuartzRecord()).tetrahedra)
    expect(analysis.summary).toMatch(/single core Si site forms a tetrahedron/i)
  })

  it('reports an incomplete Si coordination instead of silently omitting it', () => {
    const structure = syntheticStructure(tetrahedralCluster().slice(0, 4))
    const analysis = analyseSilicateStructure(structure)
    expect(analysis.status).toBe('no-tetrahedra')
    expect(analysis.siSiteCount).toBe(1)
    expect(analysis.tetrahedra).toEqual([])
    expect(analysis.issues).toHaveLength(1)
    expect(analysis.issues[0]).toMatchObject({
      label: 'Si',
      element: 'Si',
      coordination: 3,
      reason: 'incomplete coordination',
    })
    expect(analysis.summary).toMatch(/no core Si site has exactly four O ligands/i)
  })

  it('analyses valid sites and lists the remaining sites as partial', () => {
    const sites = [
      ...tetrahedralCluster(),
      { label: 'Si2', element: 'Si', fract: [0.75, 0.75, 0.75] },
      { label: 'O5', element: 'O', fract: [0.75 - D, 0.75, 0.75] },
      { label: 'O6', element: 'O', fract: [0.75 + D, 0.75, 0.75] },
      { label: 'O7', element: 'O', fract: [0.75, 0.75 - D, 0.75] },
    ]
    const analysis = analyseSilicateStructure(syntheticStructure(sites))
    expect(analysis.status).toBe('partial')
    expect(analysis.siSiteCount).toBe(2)
    expect(analysis.tetrahedra).toHaveLength(1)
    expect(analysis.tetrahedra[0].label).toBe('Si')
    expect(analysis.issues).toHaveLength(1)
    expect(analysis.issues[0]).toMatchObject({
      label: 'Si2',
      coordination: 3,
      reason: 'incomplete coordination',
    })
    expect(analysis.summary).toMatch(/1 of 2 core Si sites/i)
  })

  it('explains why a non-silicate structure cannot be analysed', () => {
    for (const record of [buildHaliteRecord(), buildRutileRecord(), buildCalciteRecord()]) {
      const analysis = analyseSilicateStructure(record.structure)
      expect(analysis.status).toBe('no-silicon')
      expect(analysis.tetrahedra).toEqual([])
      expect(analysis.issues).toEqual([])
      expect(analysis.summary).toMatch(/analysis does not apply/i)
    }
  })

  it('keeps the periodic-boundary bridging classification for imported quartz', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    const analysis = analyseSilicateStructure(imported.record!.structure)
    const si = analysis.tetrahedra[0]
    expect(si.bridgingCount).toBe(4)
    expect(si.bonds.map((b) => b.siBridging)).toEqual([true, true, true, true])
    expect(new Set(si.bonds.map((b) => b.ligandLabel)).size).toBe(1)
  })

  it('is deterministic for the same imported structure', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    expect(analyseSilicateStructure(imported.record!.structure)).toEqual(
      analyseSilicateStructure(imported.record!.structure),
    )
  })

  it('labels results calculated, exposes no verdict, and leaves the registered result untouched', async () => {
    const registeredBefore = analyse(buildBerylRecord())
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    const analysis = analyseSilicateStructure(imported.record!.structure)

    expect(analysis.valueClass).toBe('calculated')
    expect(analysis.method).toMatch(/not a bond-order/i)
    expect('verdict' in analysis).toBe(false)
    expect('difference' in analysis).toBe(false)
    expect(imported.record!.bundled).toBe(false)
    expect(imported.record!.id).not.toBe('beryl')

    expect(analyse(buildBerylRecord())).toEqual(registeredBefore)
    expect(registeredBefore.tetrahedra[0].bridgingMean).toBeCloseTo(1.5947, 4)
    expect(registeredBefore.tetrahedra[0].nonBridgingMean).toBeCloseTo(1.6188, 4)
  })
})

describe('evaluateBridgingContrast — fixed decision rule', () => {
  it('returns consistent, inconsistent, insufficient contrast and not evaluable', () => {
    expect(evaluateBridgingContrast({ bridgingMean: 1.5947, nonBridgingMean: 1.6188 }).verdict).toBe('consistent')
    expect(evaluateBridgingContrast({ bridgingMean: 1.6188, nonBridgingMean: 1.5947 }).verdict).toBe('inconsistent')
    expect(evaluateBridgingContrast({ bridgingMean: 1.6, nonBridgingMean: 1.605 }).verdict).toBe('insufficient contrast')
    expect(evaluateBridgingContrast({ bridgingMean: null, nonBridgingMean: 1.6188 }).verdict).toBe('not evaluable')
    expect(evaluateBridgingContrast({ bridgingMean: 1.5947, nonBridgingMean: null }).verdict).toBe('not evaluable')
    expect(
      evaluateBridgingContrast({ bridgingMean: Number.NaN, nonBridgingMean: 1.6188 }).verdict,
    ).toBe('not evaluable')
  })

  it('keeps the operational threshold fixed at 0.010 Å', () => {
    expect(BRIDGING_VERDICT_THRESHOLD).toBe(0.01)
    const at = evaluateBridgingContrast({ bridgingMean: 1.61, nonBridgingMean: 1.62 })
    expect(at.verdict).toBe('consistent')
    expect(at.difference).toBeCloseTo(0.01, 10)
    expect(at.threshold).toBe(BRIDGING_VERDICT_THRESHOLD)
    expect(evaluateBridgingContrast({ bridgingMean: 1.6, nonBridgingMean: 1.6099 }).verdict).toBe('insufficient contrast')
    expect(evaluateBridgingContrast({ bridgingMean: 1.62, nonBridgingMean: 1.61 }).verdict).toBe('inconsistent')
  })

  it('gives the beryl result as consistent with a 0.0241 Å difference', () => {
    const si = sole(buildBerylRecord())
    const result = evaluateBridgingContrast({
      bridgingMean: si.bridgingMean,
      nonBridgingMean: si.nonBridgingMean,
    })
    expect(result.verdict).toBe('consistent')
    expect(result.difference).not.toBeNull()
    expect(result.difference as number).toBeCloseTo(0.0241, 4)
  })
})