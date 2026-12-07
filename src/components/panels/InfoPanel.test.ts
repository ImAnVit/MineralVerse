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

// Same store boundary as ChemistryTab.test.ts: zustand v5 serves a frozen
// getInitialState() as the server snapshot, so the active record is supplied
// directly rather than through the real store.
const active = vi.hoisted(() => ({ record: null as MineralRecord | null }))

vi.mock('../../state/store', () => ({
  useActiveMineral: () => active.record,
  useStore: <T,>(selector: (s: { setPage: (p: string) => void }) => T): T =>
    selector({ setPage: () => {} }),
}))

async function render(record: MineralRecord): Promise<string> {
  active.record = record
  const { InfoPanel } = await import('./InfoPanel')
  return renderToStaticMarkup(createElement(InfoPanel))
}

function headerFormula(markup: string): string {
  const start = markup.indexOf('<span class="formula info-formula">')
  const end = markup.indexOf('<div class="info-name">', start)
  if (start === -1 || end === -1) throw new Error('no info-formula rendered')
  return markup.slice(start, end).replace(/<[^>]*>/g, '')
}

describe('InfoPanel header shows the conventional mineral formula', () => {
  it('shows gypsum as CaSO4·2H2O, not the merged CaSO6H4', async () => {
    const markup = await render(buildGypsumRecord())
    expect(headerFormula(markup)).toBe('CaSO4·2H2O')
    expect(markup).toContain('O<sub>4</sub>')
    expect(markup).toContain('·2')
    expect(markup).toContain('H<sub>2</sub>')
    expect(markup).not.toContain('O<sub>6</sub>')
  })

  it('renders all six bundled minerals exactly as stored', async () => {
    const expected: [MineralRecord, string][] = [
      [buildQuartzRecord(), 'SiO2'],
      [buildHaliteRecord(), 'NaCl'],
      [buildCalciteRecord(), 'CaCO3'],
      [buildBerylRecord(), 'Be3Al2Si6O18'],
      [buildRutileRecord(), 'TiO2'],
      [buildGypsumRecord(), 'CaSO4·2H2O'],
    ]
    for (const [record, formula] of expected) {
      const markup = await render(record)
      expect(headerFormula(markup), record.id).toBe(formula)
      expect(markup).toContain(record.name)
    }
  })

  it('leaves the derived molar mass and density unchanged', async () => {
    const markup = await render(buildGypsumRecord())
    expect(markup).toContain('172.164')
    expect(markup).toContain('2.306')
    expect(markup).toContain('monoclinic')
  })
})