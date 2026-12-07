import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildQuartzRecord,
  buildRutileRecord,
} from '../../data/library'
import type { MineralRecord } from '../../types/mineral'

// zustand v5 serves getInitialState() as the React server snapshot, and that
// state is frozen at store creation with quartz active. renderToStaticMarkup
// therefore cannot observe any other mineral through the real store, so the
// state boundary is supplied directly. store.persist.test.ts covers the wiring
// from the store to these same builders.
const active = vi.hoisted(() => ({ record: null as MineralRecord | null }))

vi.mock('../../state/store', () => ({
  useActiveMineral: () => active.record,
  useStore: <T,>(selector: (s: { display: { palette: string } }) => T): T =>
    selector({ display: { palette: 'jmol' } }),
}))

async function render(record: MineralRecord): Promise<string> {
  active.record = record
  const { ChemistryTab } = await import('./ChemistryTab')
  return renderToStaticMarkup(createElement(ChemistryTab))
}

function oxidationCard(markup: string): string | null {
  const start = markup.indexOf('<h3>Oxidation states</h3>')
  if (start === -1) return null
  const end = markup.indexOf('Bonding', start)
  return markup.slice(start, end === -1 ? undefined : end)
}

describe('ChemistryTab oxidation states card', () => {
  it('hides the whole card for a record that reports no oxidation states', async () => {
    const markup = await render(buildHaliteRecord())
    expect(markup).not.toContain('Oxidation states')
    expect(markup).not.toContain('ox-row')
    expect(markup).not.toContain('ox-chip')
  })

  it('does not claim encyclopedic provenance or a charge-balance caption for an empty list', async () => {
    const markup = await render(buildHaliteRecord())
    expect(markup).not.toContain('Formal oxidation states for charge balance')
    expect(oxidationCard(markup)).toBeNull()
  })

  it('keeps the quartz card with both chips, its caption and its badge', async () => {
    const markup = await render(buildQuartzRecord())
    const card = oxidationCard(markup)
    expect(card).not.toBeNull()
    expect(card).toContain('Encyclopedic')
    expect(card).toContain('Formal oxidation states for charge balance in SiO2')
    expect(card!.match(/ox-chip/g)).toHaveLength(2)
    expect(card).toContain('Si<sup>+4</sup>')
    expect(card).toContain('O<sup>−2</sup>')
  })

  it('leaves the surrounding halite chemistry cards intact', async () => {
    const markup = await render(buildHaliteRecord())
    expect(markup).toContain('Composition')
    expect(markup).toContain('Physical &amp; optical properties')
    expect(markup).toContain('Bonding &amp; framework')
    expect(markup).toContain('2.168 g/cm³ (measured); 2.165 g/cm³ (calculated)')
  })

  it('hides the oxidation card for calcite and shows its own handbook densities', async () => {
    const markup = await render(buildCalciteRecord())
    expect(oxidationCard(markup)).toBeNull()
    expect(markup).not.toContain('Formal oxidation states for charge balance')
    expect(markup).toContain('Composition')
    expect(markup).toContain('Bonding &amp; framework')
    expect(markup).toContain('2.7102(2) g/cm³ (measured); 2.711 g/cm³ (calculated)')
    expect(markup).not.toContain('2.168')
  })
})

// The composition heading is a display of the stored conventional formula. The
// element cards below it are the parsed composition and must stay merged.
function chemFormula(markup: string): string {
  const start = markup.indexOf('<span class="formula chem-formula">')
  const end = markup.indexOf('<div class="chem-mass">', start)
  if (start === -1 || end === -1) throw new Error('no chem-formula rendered')
  return markup.slice(start, end).replace(/<[^>]*>/g, '')
}

function elementCard(markup: string, symbol: string): string {
  const marker = `<div class="element-symbol">${symbol}</div>`
  const at = markup.indexOf(marker)
  if (at === -1) throw new Error(`no element card for ${symbol}`)
  const start = markup.lastIndexOf('<div class="element-card"', at)
  const next = markup.indexOf('<div class="element-card"', at)
  return markup.slice(start, next === -1 ? undefined : next)
}

describe('ChemistryTab composition heading shows the conventional mineral formula', () => {
  it('shows gypsum as CaSO4·2H2O, not the merged CaSO6H4', async () => {
    const markup = await render(buildGypsumRecord())
    expect(chemFormula(markup)).toBe('CaSO4·2H2O')
    expect(markup).toContain('O<sub>4</sub>')
    expect(markup).toContain('·2')
    expect(markup).toContain('H<sub>2</sub>')
  })

  it('still reports the merged composition in the element cards and molar mass', async () => {
    const markup = await render(buildGypsumRecord())
    expect(elementCard(markup, 'O')).toContain('<dt>Atoms / f.u.</dt><dd>6</dd>')
    expect(elementCard(markup, 'H')).toContain('<dt>Atoms / f.u.</dt><dd>4</dd>')
    expect(elementCard(markup, 'Ca')).toContain('<dt>Atoms / f.u.</dt><dd>1</dd>')
    expect(elementCard(markup, 'S')).toContain('<dt>Atoms / f.u.</dt><dd>1</dd>')
    expect(markup).toContain('172.164 g/mol')
    expect(markup).toContain('55.76')
    expect(markup).toContain('2.34')
  })

  it('renders the other five bundled formulas unchanged', async () => {
    const expected: [MineralRecord, string][] = [
      [buildQuartzRecord(), 'SiO2'],
      [buildHaliteRecord(), 'NaCl'],
      [buildCalciteRecord(), 'CaCO3'],
      [buildBerylRecord(), 'Be3Al2Si6O18'],
      [buildRutileRecord(), 'TiO2'],
    ]
    for (const [record, formula] of expected) {
      expect(chemFormula(await render(record)), record.id).toBe(formula)
    }
  })

  it('keeps the beryl and rutile element cards intact', async () => {
    const beryl = await render(buildBerylRecord())
    expect(elementCard(beryl, 'Be')).toContain('<dt>Atoms / f.u.</dt><dd>3</dd>')
    expect(elementCard(beryl, 'O')).toContain('<dt>Atoms / f.u.</dt><dd>18</dd>')
    const rutile = await render(buildRutileRecord())
    expect(elementCard(rutile, 'Ti')).toContain('<dt>Atoms / f.u.</dt><dd>1</dd>')
    expect(elementCard(rutile, 'O')).toContain('<dt>Atoms / f.u.</dt><dd>2</dd>')
  })
})