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
import type { MineralRecord } from '../types/mineral'
import { siteEnvironments, type SiteEnvironment, type SiteEnvironmentsResult } from './environment'

const RECORDS: MineralRecord[] = [
  buildQuartzRecord(),
  buildHaliteRecord(),
  buildCalciteRecord(),
  buildBerylRecord(),
  buildRutileRecord(),
  buildGypsumRecord(),
  buildPyriteRecord(),
  buildForsteriteRecord(),
  buildGrossularRecord(),
]

function environments(record: MineralRecord): SiteEnvironmentsResult {
  return siteEnvironments(record.structure)
}

function cation(env: SiteEnvironmentsResult, label: string): SiteEnvironment {
  const site = env.cationSites.find((s) => s.label === label)
  if (!site) throw new Error(`No cation site "${label}" in ${env.cationSites.map((s) => s.label).join(', ')}`)
  return site
}

function anion(env: SiteEnvironmentsResult, label: string): SiteEnvironment {
  const site = env.anionSites.find((s) => s.label === label)
  if (!site) throw new Error(`No anion site "${label}" in ${env.anionSites.map((s) => s.label).join(', ')}`)
  return site
}

function tally(site: SiteEnvironment): Record<string, number> {
  return Object.fromEntries(site.neighbourCounts.map(({ element, count }) => [element, count]))
}

function siteIdentities(list: SiteEnvironment[]): [string, string, number][] {
  return list.map((s) => [s.label, s.element, s.multiplicity])
}

describe('siteEnvironments — output contract', () => {
  it('marks the result as calculated and discloses the geometric criterion', () => {
    const env = environments(buildQuartzRecord())
    expect(env.valueClass).toBe('calculated')
    expect(env.supercell).toContain('1×1×1')
    expect(env.bondCriterion).toContain('1.25')
    expect(env.bondCriterion).toContain('0.4')
    expect(env.method).toMatch(/geometric/i)
    expect(env.method).toMatch(/not a bond-order analysis/i)
  })

  it('reports every crystallographic site exactly once, with no boundary centres', () => {
    for (const record of RECORDS) {
      const env = environments(record)
      expect(env.cationSites.length + env.anionSites.length).toBe(record.structure.sites.length)
      const indexes = [...env.cationSites, ...env.anionSites].map((s) => s.siteIndex)
      expect(new Set(indexes).size).toBe(indexes.length)
      expect(indexes).toEqual([...indexes].sort((a, b) => a - b))
    }
  })

  it('is deterministic and independent of formula, name, properties and bundled status', () => {
    const record = buildQuartzRecord()
    const first = environments(record)
    const second = environments(record)
    expect(first).toEqual(second)

    const altered: MineralRecord = {
      ...record,
      name: '',
      formula: '',
      bundled: false,
      properties: null,
      raman: null,
      geology: null,
      sources: [],
    }
    expect(environments(altered)).toEqual(first)
  })

  it('returns identical core environments at 1×1×1 and 2×2×2', () => {
    for (const record of RECORDS) {
      const one = siteEnvironments(record.structure, [1, 1, 1])
      const two = siteEnvironments(record.structure, [2, 2, 2])
      expect(two.cationSites).toEqual(one.cationSites)
      expect(two.anionSites).toEqual(one.anionSites)
    }
  })

  it('works for an imported CIF record without curated properties', async () => {
    const imported = await recordFromCif(BUNDLED_QUARTZ_CIF, 'imported-quartz.cif')
    expect(imported.record).not.toBeNull()
    expect(imported.record!.properties).toBeNull()
    expect(imported.record!.sources).toEqual([])
    expect(siteEnvironments(imported.record!.structure)).toEqual(
      siteEnvironments(buildQuartzRecord().structure),
    )
  })
})

describe('siteEnvironments — α-quartz', () => {
  const env = environments(buildQuartzRecord())

  it('reports one Si site, CN 4, bonded only to O', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['Si', 'Si', 3]])
    const si = cation(env, 'Si')
    expect(si.coordination).toBe(4)
    expect(tally(si)).toEqual({ O: 4 })
    expect(si.distanceMin).toBeCloseTo(1.6046, 3)
    expect(si.distanceMax).toBeCloseTo(1.6137, 3)
  })

  it('reports the O site bonded to two Si', () => {
    expect(siteIdentities(env.anionSites)).toEqual([['O', 'O', 6]])
    expect(tally(anion(env, 'O'))).toEqual({ Si: 2 })
  })
})

describe('siteEnvironments — halite', () => {
  const env = environments(buildHaliteRecord())

  it('reports Na CN 6 and excludes the cation–cation contacts', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['Na', 'Na', 4]])
    const na = cation(env, 'Na')
    expect(na.coordination).toBe(6)
    expect(tally(na)).toEqual({ Cl: 6 })
    expect(na.distanceMin).toBeCloseTo(2.7266, 3)
    expect(na.distanceMax).toBeCloseTo(2.7266, 3)
  })

  it('reports Cl bonded to six Na', () => {
    expect(siteIdentities(env.anionSites)).toEqual([['Cl', 'Cl', 4]])
    expect(tally(anion(env, 'Cl'))).toEqual({ Na: 6 })
  })
})

describe('siteEnvironments — calcite', () => {
  const env = environments(buildCalciteRecord())

  it('reports Ca CN 6', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['Ca', 'Ca', 6]])
    const ca = cation(env, 'Ca')
    expect(ca.coordination).toBe(6)
    expect(tally(ca)).toEqual({ O: 6 })
    expect(ca.distanceMin).toBeCloseTo(2.3596, 3)
    expect(ca.distanceMax).toBeCloseTo(2.3596, 3)
  })

  it('reports carbonate C and O as anion environments', () => {
    expect(siteIdentities(env.anionSites)).toEqual([
      ['C', 'C', 6],
      ['O', 'O', 18],
    ])
    expect(tally(anion(env, 'C'))).toEqual({ O: 3 })
    expect(tally(anion(env, 'O'))).toEqual({ C: 1, Ca: 2 })
  })
})

describe('siteEnvironments — beryl', () => {
  const env = environments(buildBerylRecord())

  it('reports Be 4, Al 6 and Si 4', () => {
    expect(siteIdentities(env.cationSites)).toEqual([
      ['Be', 'Be', 6],
      ['Al', 'Al', 4],
      ['Si', 'Si', 12],
    ])
    expect(cation(env, 'Be').coordination).toBe(4)
    expect(cation(env, 'Be').distanceMin).toBeCloseTo(1.6558, 3)
    expect(cation(env, 'Al').coordination).toBe(6)
    expect(cation(env, 'Al').distanceMin).toBeCloseTo(1.9064, 3)
    expect(cation(env, 'Al').distanceMax).toBeCloseTo(1.9065, 3)
    expect(cation(env, 'Si').coordination).toBe(4)
    expect(cation(env, 'Si').distanceMin).toBeCloseTo(1.5941, 3)
    expect(cation(env, 'Si').distanceMax).toBeCloseTo(1.6188, 3)
    expect(tally(cation(env, 'Be'))).toEqual({ O: 4 })
    expect(tally(cation(env, 'Al'))).toEqual({ O: 6 })
    expect(tally(cation(env, 'Si'))).toEqual({ O: 4 })
  })

  it('keeps the two oxygen sites distinct', () => {
    expect(siteIdentities(env.anionSites)).toEqual([
      ['O1', 'O', 12],
      ['O2', 'O', 24],
    ])
    expect(tally(anion(env, 'O1'))).toEqual({ Si: 2 })
    expect(tally(anion(env, 'O2'))).toEqual({ Al: 1, Be: 1, Si: 1 })
  })
})

describe('siteEnvironments — rutile', () => {
  const env = environments(buildRutileRecord())

  it('reports Ti CN 6 and O bonded to three Ti', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['Ti', 'Ti', 2]])
    const ti = cation(env, 'Ti')
    expect(ti.coordination).toBe(6)
    expect(tally(ti)).toEqual({ O: 6 })
    expect(ti.distanceMin).toBeCloseTo(1.9472, 3)
    expect(ti.distanceMax).toBeCloseTo(1.9818, 3)
    expect(siteIdentities(env.anionSites)).toEqual([['O', 'O', 4]])
    expect(tally(anion(env, 'O'))).toEqual({ Ti: 3 })
  })
})

describe('siteEnvironments — gypsum', () => {
  const env = environments(buildGypsumRecord())

  it('reports Ca CN 8 and S CN 4', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['CA1', 'Ca', 4]])
    const ca = cation(env, 'CA1')
    expect(ca.coordination).toBe(8)
    expect(tally(ca)).toEqual({ O: 8 })
    expect(ca.distanceMin).toBeCloseTo(2.357, 3)
    expect(ca.distanceMax).toBeCloseTo(2.5622, 3)
    expect(tally(anion(env, 'S2'))).toEqual({ O: 4 })
  })

  it('distinguishes sulfate O from water O and reports both H sites', () => {
    expect(siteIdentities(env.anionSites)).toEqual([
      ['S2', 'S', 4],
      ['O3', 'O', 8],
      ['O4', 'O', 8],
      ['O5', 'O', 8],
      ['H6', 'H', 8],
      ['H7', 'H', 8],
    ])
    expect(tally(anion(env, 'O3'))).toEqual({ Ca: 1, S: 1 })
    expect(tally(anion(env, 'O4'))).toEqual({ Ca: 2, S: 1 })
    expect(tally(anion(env, 'O5'))).toEqual({ Ca: 1, H: 2 })
    expect(tally(anion(env, 'H6'))).toEqual({ O: 1 })
    expect(tally(anion(env, 'H7'))).toEqual({ O: 1 })
  })
})

describe('siteEnvironments — pyrite', () => {
  const env = environments(buildPyriteRecord())

  it('reports Fe CN 6 and the disulfide S environment', () => {
    expect(siteIdentities(env.cationSites)).toEqual([['Fe1', 'Fe', 4]])
    const fe = cation(env, 'Fe1')
    expect(fe.coordination).toBe(6)
    expect(tally(fe)).toEqual({ S: 6 })
    expect(fe.distanceMin).toBeCloseTo(2.2658, 3)
    expect(fe.distanceMax).toBeCloseTo(2.2658, 3)
    expect(siteIdentities(env.anionSites)).toEqual([['S2', 'S', 8]])
    expect(tally(anion(env, 'S2'))).toEqual({ Fe: 3, S: 1 })
  })
})

describe('siteEnvironments — forsterite', () => {
  const env = environments(buildForsteriteRecord())

  it('reports Mg1, Mg2 and Si coordination', () => {
    expect(siteIdentities(env.cationSites)).toEqual([
      ['Mg1', 'Mg', 4],
      ['Mg2', 'Mg', 4],
      ['Si', 'Si', 4],
    ])
    const mg1 = cation(env, 'Mg1')
    const mg2 = cation(env, 'Mg2')
    expect(mg1.coordination).toBe(6)
    expect(mg1.distanceMin).toBeCloseTo(2.0683, 3)
    expect(mg1.distanceMax).toBeCloseTo(2.1318, 3)
    expect(mg2.coordination).toBe(6)
    expect(mg2.distanceMin).toBeCloseTo(2.0512, 3)
    expect(mg2.distanceMax).toBeCloseTo(2.2144, 3)
    expect(cation(env, 'Si').coordination).toBe(4)
    expect(cation(env, 'Si').distanceMin).toBeCloseTo(1.6149, 3)
    expect(cation(env, 'Si').distanceMax).toBeCloseTo(1.653, 3)
    expect(tally(mg1)).toEqual({ O: 6 })
    expect(tally(mg2)).toEqual({ O: 6 })
    expect(tally(cation(env, 'Si'))).toEqual({ O: 4 })
  })

  it('reports every O site bonded to three Mg and one Si', () => {
    expect(siteIdentities(env.anionSites)).toEqual([
      ['O1', 'O', 4],
      ['O2', 'O', 4],
      ['O3', 'O', 8],
    ])
    for (const label of ['O1', 'O2', 'O3']) {
      expect(tally(anion(env, label))).toEqual({ Mg: 3, Si: 1 })
    }
  })
})

describe('siteEnvironments — grossular', () => {
  const env = environments(buildGrossularRecord())

  it('reports Al 6, Ca 8 and Si 4', () => {
    expect(siteIdentities(env.cationSites)).toEqual([
      ['Ca', 'Ca', 24],
      ['Al', 'Al', 16],
      ['Si', 'Si', 24],
    ])
    expect(cation(env, 'Al').coordination).toBe(6)
    expect(cation(env, 'Al').distanceMin).toBeCloseTo(1.9212, 3)
    expect(cation(env, 'Ca').coordination).toBe(8)
    expect(cation(env, 'Ca').distanceMin).toBeCloseTo(2.3192, 3)
    expect(cation(env, 'Ca').distanceMax).toBeCloseTo(2.4927, 3)
    expect(cation(env, 'Si').coordination).toBe(4)
    expect(cation(env, 'Si').distanceMin).toBeCloseTo(1.6469, 3)
  })

  it('reports every O bonded to one Al, two Ca and one Si', () => {
    expect(siteIdentities(env.anionSites)).toEqual([['O', 'O', 96]])
    expect(tally(anion(env, 'O'))).toEqual({ Al: 1, Ca: 2, Si: 1 })
  })
})
