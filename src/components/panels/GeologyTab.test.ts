import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildHaliteRecord, buildQuartzRecord } from '../../data/library'
import { HALITE_GEOLOGY } from '../../data/halite'
import type { MineralRecord } from '../../types/mineral'

// zustand v5 serves getInitialState() as the React server snapshot, frozen at
// store creation with quartz active, so renderToStaticMarkup cannot observe
// another mineral through the real store. The state boundary is supplied
// directly; store.persist.test.ts covers the store-to-builder wiring.
const active = vi.hoisted(() => ({ record: null as MineralRecord | null }))

vi.mock('../../state/store', () => ({
  useActiveMineral: () => active.record,
}))

async function render(record: MineralRecord): Promise<string> {
  active.record = record
  const { GeologyTab } = await import('./GeologyTab')
  return renderToStaticMarkup(createElement(GeologyTab))
}

function polymorphCard(markup: string): string | null {
  const heading = /<h3>[^<]*polymorphs<\/h3>/i.exec(markup)
  if (!heading) return null
  const next = markup.indexOf('<h3>', heading.index + heading[0].length)
  return markup.slice(heading.index, next === -1 ? undefined : next)
}

// A non-silica species whose polymorph list is sourced but whose stability field
// is not reported — the shape that exposes the hardcoded SiO2 heading and the
// stability-field badge. Built from halite so no curated data is invented here.
const NON_SILICA: MineralRecord = {
  ...buildHaliteRecord(),
  id: 'fixture-non-silica',
  name: 'Calcite',
  formula: 'CaCO3',
  geology: {
    ...HALITE_GEOLOGY,
    stabilityNote: {
      label: 'Stability field',
      value: 'Not reported in the source entry.',
      provenance: { kind: 'unknown', source: 'Handbook of Mineralogy', referenceId: 'hom-halite' },
    },
    polymorphs: [
      { name: 'Aragonite', formula: 'CaCO3', stability: 'CaCO3 trimorph; stability field not reported.' },
      { name: 'Vaterite', formula: 'CaCO3', stability: 'CaCO3 trimorph; stability field not reported.' },
    ],
    provenance: { kind: 'literature', source: 'Handbook of Mineralogy', referenceId: 'hom-halite' },
  },
}

describe('GeologyTab polymorph card', () => {
  it('uses a generic heading for a non-silica mineral', async () => {
    const markup = await render(NON_SILICA)
    const card = polymorphCard(markup)
    expect(card).not.toBeNull()
    expect(card).toContain('<h3>Polymorphs</h3>')
    expect(markup).not.toContain('SiO₂ polymorphs')
  })

  it('badges a sourced non-silica polymorph list with its own provenance, not the unknown stability field', async () => {
    const card = polymorphCard(await render(NON_SILICA))
    expect(card).toContain('Literature')
    expect(card).not.toContain('Unknown')
  })

  it('lists the polymorph rows it was given', async () => {
    const card = polymorphCard(await render(NON_SILICA))!
    expect(card).toContain('Aragonite')
    expect(card).toContain('Vaterite')
  })

  it('keeps the quartz SiO₂ heading and its Hemley literature badge', async () => {
    const markup = await render(buildQuartzRecord())
    const card = polymorphCard(markup)
    expect(card).not.toBeNull()
    expect(card).toContain('<h3>SiO₂ polymorphs</h3>')
    expect(card).toContain('Literature')
    expect(card).toContain('Hemley')
  })

  it('omits the card entirely when there are no polymorphs', async () => {
    expect(polymorphCard(await render(buildHaliteRecord()))).toBeNull()
  })
})

describe('GeologyTab silica-only diagram', () => {
  it('does not draw the SiO₂ P–T diagram for a non-silica mineral', async () => {
    const markup = await render(NON_SILICA)
    expect(markup).not.toContain('pt-chart')
    expect(markup).not.toContain('SCHEMATIC')
    expect(markup).not.toContain('Hemley')
  })

  it('still draws it for quartz', async () => {
    const markup = await render(buildQuartzRecord())
    expect(markup).toContain('pt-chart')
    expect(markup).toContain('SCHEMATIC')
  })
})