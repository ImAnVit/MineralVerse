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
  const { ForsteriteMgDistortionInvestigation } = await import(
    './ForsteriteMgDistortionInvestigation'
  )
  return renderToStaticMarkup(createElement(ForsteriteMgDistortionInvestigation))
}

describe('ForsteriteMgDistortionInvestigation', () => {
  it('renders the question, both sites and the three engine-computed metrics', async () => {
    const markup = await render([buildForsteriteRecord()])
    expect(markup).toContain('Baur distortion index')
    expect(markup).toContain('Mg1')
    expect(markup).toContain('Mg2')
    expect(markup.match(/Octahedral/g)).toHaveLength(2)
    expect(markup).toContain('1.1767')
    expect(markup).toContain('3.3257')
    expect(markup).toContain('1.027187')
    expect(markup).toContain('1.026306')
    expect(markup).toContain('96.305')
    expect(markup).toContain('90.572')
  })

  it('states each direction and reports the disagreement without a composite', async () => {
    const markup = await render([buildForsteriteRecord()])
    expect(markup).toContain('indicates greater distortion for Mg2')
    expect(markup).toContain('indicates greater distortion for Mg1')
    expect(markup).toContain('No unanimous ranking')
    expect(markup).toContain('do not produce a unanimous ranking')
    expect(markup).toMatch(/no composite score/i)
    expect(markup).toContain('COD 9000319')
  })

  it('reports not evaluable and no metric values when forsterite is missing', async () => {
    const markup = await render([])
    expect(markup).toContain('not evaluable')
    expect(markup).not.toContain('1.1767')
    expect(markup).not.toContain('No unanimous ranking')
  })

  it('reports not evaluable and no metric values when Mg1 cannot be analysed', async () => {
    const record = buildForsteriteRecord()
    const withoutMg1: MineralRecord = {
      ...record,
      structure: {
        ...record.structure,
        atoms: record.structure.atoms.filter((atom) => atom.label !== 'Mg1'),
      },
    }
    const markup = await render([withoutMg1])
    expect(markup).toMatch(/not evaluable/i)
    expect(markup).toContain('Mg1')
    expect(markup).not.toContain('1.1767')
    expect(markup).not.toContain('No unanimous ranking')
  })
})