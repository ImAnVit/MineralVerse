import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildForsteriteRecord } from '../../data/library'
import type { MineralRecord } from '../../types/mineral'

const state = vi.hoisted(() => ({ minerals: [] as MineralRecord[] }))

vi.mock('../../state/store', () => ({
  useStore: <T,>(selector: (s: { minerals: MineralRecord[] }) => T): T => selector(state),
}))

async function render(records: MineralRecord[]): Promise<string> {
  state.minerals = records
  const { ForsteriteMgCoordinationInvestigation } = await import(
    './ForsteriteMgCoordinationInvestigation'
  )
  return renderToStaticMarkup(createElement(ForsteriteMgCoordinationInvestigation))
}

describe('ForsteriteMgCoordinationInvestigation', () => {
  it('renders both sites, the individual bonds and the engine-derived statistics', async () => {
    const markup = await render([buildForsteriteRecord()])
    expect(markup).toContain('Investigation 3')
    expect(markup).toContain('Mg1')
    expect(markup).toContain('Mg2')
    for (const value of [
      '2.0949', '2.1327',
      '2.0683', '2.0845', '2.1318',
      '2.0512', '2.0670', '2.1821', '2.2144',
      '0.0636', '0.1632',
      '74.84', '105.16', '71.71', '109.97', '30.32', '38.26',
    ]) {
      expect(markup, value).toContain(value)
    }
    expect(markup.match(/2\.0683/g)).toHaveLength(4)
    expect(markup.match(/2\.1318/g)).toHaveLength(4)
    expect(markup.match(/2\.2144/g)).toHaveLength(4)
  })

  it('relates the observed geometry to the Investigation 2 metric directions', async () => {
    const markup = await render([buildForsteriteRecord()])
    expect(markup).toContain('longer at Mg2')
    expect(markup).toContain('A longer mean bond is not')
    expect(markup).toContain('wider range')
    expect(markup).toContain('Baur distortion Δ is larger at Mg2')
    expect(markup).toContain('consistent with its larger Δ')
    expect(markup).toContain('Quadratic elongation λ is larger at Mg1')
    expect(markup).toContain('Angle variance σ² is larger at Mg1')
    expect(markup).toContain('wider angular min–max span')
    expect(markup).toMatch(/no composite score/i)
    expect(markup).toMatch(/descriptive associations/i)
    expect(markup).toContain('COD 9000319')
  })

  it('reports not evaluable and no values when forsterite is missing', async () => {
    const markup = await render([])
    expect(markup).toMatch(/not evaluable/i)
    expect(markup).not.toContain('2.0949')
    expect(markup).not.toContain('longer at Mg2')
  })

  it('reports not evaluable and no values when Mg1 cannot be analysed', async () => {
    const record = buildForsteriteRecord()
    const withoutO3: MineralRecord = {
      ...record,
      structure: {
        ...record.structure,
        atoms: record.structure.atoms.filter((atom) => atom.label !== 'O3'),
      },
    }
    const markup = await render([withoutO3])
    expect(markup).toMatch(/not evaluable/i)
    expect(markup).toContain('Mg1')
    expect(markup).not.toContain('2.0949')
    expect(markup).not.toContain('longer at Mg2')
  })
})