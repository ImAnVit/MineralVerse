import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildBerylRecord, buildQuartzRecord } from '../../data/library'
import type { MineralRecord } from '../../types/mineral'

const active = vi.hoisted(() => ({ record: null as MineralRecord | null }))

vi.mock('../../state/store', () => ({
  useActiveMineral: () => active.record,
  useStore: <T,>(selector: (state: { pushToast: () => void }) => T): T =>
    selector({ pushToast: () => {} }),
}))

async function render(record: MineralRecord): Promise<string> {
  active.record = record
  const { StructureTab } = await import('./StructureTab')
  return renderToStaticMarkup(createElement(StructureTab))
}

function siteSymmetryCard(markup: string): string {
  const start = markup.indexOf('<h3>Site symmetry</h3>')
  if (start === -1) throw new Error('Site symmetry card not rendered')
  const next = markup.indexOf('<h3>', start + '<h3>Site symmetry</h3>'.length)
  return markup.slice(start, next === -1 ? undefined : next)
}

function siteRow(card: string, label: string): string {
  const marker = `<td class="mono">${label}</td>`
  const at = card.indexOf(marker)
  if (at === -1) throw new Error(`Site row ${label} not rendered`)
  const start = card.lastIndexOf('<tr', at)
  const end = card.indexOf('</tr>', at)
  if (start === -1 || end === -1) throw new Error(`Malformed site row ${label}`)
  return card.slice(start, end + '</tr>'.length)
}

describe('StructureTab site symmetry', () => {
  it('shows quartz site identity, point group, order, status and source operations', async () => {
    const card = siteSymmetryCard(await render(buildQuartzRecord()))
    const silicon = siteRow(card, 'Si')
    const oxygen = siteRow(card, 'O')
    expect(silicon).toContain('<td class="mono">2</td>')
    expect(silicon).toContain('Confirmed')
    expect(silicon).toContain('matches')
    expect(silicon).toContain('x,y,z')
    expect(oxygen).toContain('<td class="mono">1</td>')
    expect(oxygen).toContain('Confirmed')
  })

  it('shows Beryl Al as rounding-compatible 32 with literal and selected orders', async () => {
    const card = siteSymmetryCard(await render(buildBerylRecord()))
    const aluminium = siteRow(card, 'Al')
    expect(aluminium).toContain('<td class="mono">32</td>')
    expect(aluminium).toContain('<td class="mono">6</td>')
    expect(aluminium).toContain('<td class="mono">2</td>')
    expect(aluminium).toContain('Rounding-compatible')
    expect(aluminium).toContain('x,x-y,1/2-z')
    expect(card).toContain('A common fixed point was verified.')
  })

  it('states the operational method and prohibits geometry or Wyckoff inference', async () => {
    const card = siteSymmetryCard(await render(buildQuartzRecord()))
    expect(card).toContain('1e-6')
    expect(card).toContain('1e-5')
    expect(card).toContain('not uncertainty estimates')
    expect(card).toContain('No Wyckoff position is assigned')
    expect(card).toContain('no symmetry is inferred from coordination-polyhedron geometry')
  })

  it('shows invalid operation sets honestly without inventing classifications', async () => {
    const record = buildQuartzRecord()
    record.structure.symmetryOperations = ['x,y,z', '-y,x,z']
    const card = siteSymmetryCard(await render(record))
    expect(card).toContain('Site symmetry was not evaluated.')
    expect(card).toContain('not closed under composition')
    expect(card).toContain('Invalid operations')
    expect(siteRow(card, 'Si')).toContain('<td class="mono">—</td>')
  })

  it('preserves the existing crystallographic-site and distortion interface', async () => {
    const markup = await render(buildBerylRecord())
    expect(markup).toContain('<h3>Crystallographic sites</h3>')
    expect(markup).toContain('<h3>Bond geometry</h3>')
    expect(markup).toContain('<h3>Bond angles</h3>')
    expect(markup).toContain('Δ, λ and σ² are point estimates')
  })
})
