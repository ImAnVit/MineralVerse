import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildForsteriteRecord } from '../../data/library'
import { buildSupercell } from '../../lib/crystal'
import type { SupercellBudget } from '../../lib/renderBudget'

vi.mock('../../state/store', () => ({
  useStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      display: { palette: 'jmol', autoRotate: false },
      setDisplay: () => {},
      sendViewCmd: () => {},
      selectedAtom: null,
      select: () => {},
      pushToast: () => {},
    }),
}))

async function render(budget: SupercellBudget): Promise<string> {
  const mineral = buildForsteriteRecord()
  const data = buildSupercell(mineral.structure.atoms, mineral.structure.lattice, [2, 2, 2], true)
  const { ViewerLegend } = await import('./ViewerLegend')
  return renderToStaticMarkup(createElement(ViewerLegend, { mineral, data, budget }))
}

describe('Hud budget reporting', () => {
  it('reports the displayed count and the effective supercell', async () => {
    const markup = await render({ requested: [2, 2, 2], max: 3, effective: [2, 2, 2] })
    expect(markup).toContain('421 atoms shown · 2×2×2')
    expect(markup).not.toContain('instead of the requested')
  })

  it('persistently explains an automatic reduction', async () => {
    const markup = await render({ requested: [3, 3, 3], max: 2, effective: [2, 2, 2] })
    expect(markup).toContain('421 atoms shown · 2×2×2')
    expect(markup).toContain('Showing 2×2×2 instead of the requested 3×3×3')
    expect(markup).toContain('2,400')
  })
})
