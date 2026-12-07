import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import synthesis from '../../data/evidence/scientific-synthesis.json'
import { InvestigationSynthesis } from './InvestigationSynthesis'

function render(): string {
  return renderToStaticMarkup(createElement(InvestigationSynthesis))
}

describe('InvestigationSynthesis', () => {
  it('represents all eight investigations with verification separate from scientific outcome', () => {
    const html = render()
    expect(synthesis.investigations).toHaveLength(8)
    for (const investigation of synthesis.investigations) {
      expect(html).toContain(investigation.id)
      expect(html).toContain(investigation.title)
      expect(html).toContain(investigation.verificationStatus)
      expect(html).toContain(investigation.scientificOutcome)
      expect(html).toContain(investigation.findingClass)
    }
    expect(html).toContain('Verification status is not scientific validation')
  })

  it('records P1.39 as a source-qualification NO-GO rather than a completed replication', () => {
    const html = render()
    expect(html).toContain('P1.39')
    expect(html).toContain('NO-GO')
    expect(html).toContain('source-qualification-failure')
    expect(html).toContain('No replication was completed')
  })

  it('shows recurring limitations and ranked next research opportunities', () => {
    const html = render()
    expect(synthesis.recurringLimitations.length).toBeGreaterThanOrEqual(5)
    expect(synthesis.nextResearchOpportunities.length).toBeGreaterThanOrEqual(2)
    for (const limitation of synthesis.recurringLimitations) expect(html).toContain(limitation)
    for (const opportunity of synthesis.nextResearchOpportunities) {
      expect(html).toContain(opportunity.title)
      expect(html).toContain(opportunity.evidenceReadiness)
      expect(html).toContain(opportunity.expectedValue)
    }
  })
})
