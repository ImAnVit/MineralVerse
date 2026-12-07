import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  FORSTERITE_REPLICATION_LIMITATIONS,
  evaluateForsteriteMgReplication,
  type ForsteriteMgReplicationResult,
} from '../../lib/forsteriteMgReplication'
import {
  ForsteriteMgReplicationInvestigation,
  ForsteriteMgReplicationResultView,
} from './ForsteriteMgReplicationInvestigation'
import { InvestigationPage } from './InvestigationPage'

async function result(): Promise<ForsteriteMgReplicationResult> {
  return evaluateForsteriteMgReplication()
}

function render(value: ForsteriteMgReplicationResult): string {
  return renderToStaticMarkup(createElement(ForsteriteMgReplicationResultView, { result: value }))
}

describe('ForsteriteMgReplicationResultView', () => {
  it('shows the frozen question, three determinations, provenance and full hashes', async () => {
    const value = await result()
    const html = render(value)
    expect(html).toContain('Investigation 6')
    expect(html).toContain('Registered forsterite Mg1/Mg2 replication')
    expect(html).toContain('Do PFO and RFO independently reproduce')
    for (const determination of value.determinations) {
      expect(html).toContain(determination.sampleName)
      expect(html).toContain(`COD ${determination.codId}`)
      expect(html).toContain(determination.sha256)
      expect(html).toContain(determination.publication)
    }
  })

  it('shows structural gates, both Mg sites, all metric values and individual ranking outcomes', async () => {
    const value = await result()
    const html = render(value)
    expect(html).toContain('Structural validation')
    expect(html).toContain('Si–O sanity gate')
    expect(html).toContain('Oxygen-only CN6')
    for (const determination of value.determinations) {
      expect(html).toContain(`${determination.sampleName} · reproduced`)
      for (const metric of determination.metrics) {
        expect(html).toContain(metric.mg1.toFixed(metric.decimals))
        expect(html).toContain(metric.mg2.toFixed(metric.decimals))
      }
      expect(html).toContain('Mg2')
      expect(html).toContain('Mg1')
    }
    expect(html).toContain('Reference versus PFO versus RFO')
    expect(html).toContain('Overall point-estimate replication')
    expect(html).toContain('Supported')
  })

  it('does not display metric values for a structurally invalid determination', async () => {
    const value = structuredClone(await result())
    const pfo = value.determinations.find((item) => item.id === 'pfo')!
    pfo.hashVerified = false
    pfo.overall = 'not-evaluable'
    pfo.reason = 'Frozen PFO CIF hash mismatch.'
    pfo.validation.status = 'fail'
    pfo.validation.checks[0].passed = false
    pfo.sites = null
    pfo.metrics = []
    value.overall = 'not-supported'
    const html = render(value)
    expect(html).toContain('PFO · not evaluable')
    expect(html).toContain('Frozen PFO CIF hash mismatch.')
    expect(html).toContain('Not supported')
    expect(html).not.toContain('3.061003')
  })

  it('states all limitations and the frozen method without claiming significance', async () => {
    const html = render(await result())
    for (const limitation of FORSTERITE_REPLICATION_LIMITATIONS) {
      expect(html).toContain(limitation.replaceAll("'", '&#x27;'))
    }
    expect(html).toContain('2.5875')
    expect(html).toContain('1.55–1.85')
    expect(html).toContain('twelve topologically identified cis angles')
    expect(html).toContain('No composite score')
    expect(html.toLowerCase()).not.toContain('statistically significant')
  })
})

describe('Investigation 6 registration', () => {
  it('renders its registered heading while analysis is pending', () => {
    const html = renderToStaticMarkup(createElement(ForsteriteMgReplicationInvestigation))
    expect(html).toContain('Investigation 6')
    expect(html).toContain('forsterite-replication-title')
  })

  it('registers Investigation 6 on the existing page without replacing earlier sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Eight coordinate-derived investigations')
    for (const number of [1, 2, 3, 4, 5, 6, 7]) expect(html).toContain(`Investigation ${number}`)
    expect(html).toContain('Beryl BeO4 versus SiO4 distortion')
    expect(html).toContain('Registered forsterite Mg1/Mg2 replication')
  })
})
