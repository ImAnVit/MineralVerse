import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { investigationManifests, investigationReports } from '../../data/evidence'
import { InvestigationPage } from './InvestigationPage'
import { InvestigationPortfolio } from './InvestigationPortfolio'

function render(): string {
  return renderToStaticMarkup(createElement(InvestigationPortfolio))
}

describe('InvestigationPortfolio', () => {
  it('lists all eight investigations with separate verification and scientific outcomes', () => {
    const html = render()
    expect(investigationManifests).toHaveLength(8)
    for (const manifest of investigationManifests) {
      expect(html).toContain(`Investigation ${manifest.investigation.ordinal}`)
      expect(html).toContain(manifest.investigation.title)
      expect(html).toContain(manifest.verification.status)
      expect(html).toContain(manifest.results.scientificOutcome)
    }
    expect(html).toContain('legacy-unverified')
    expect(html).toContain('not an independent verifier')
  })

  it('opens every canonical report and exposes the tested bundle download', () => {
    const html = render()
    for (const manifest of investigationManifests) {
      expect(html).toContain(`portfolio-report-${manifest.investigation.id}`)
      expect(html).toContain(`Open ${manifest.investigation.id} report`)
    }
    expect(html).toContain('href="/MineralVerse/evidence/mineralverse-p1.35.zip"')
    expect(html).toContain('download="mineralverse-p1.35.zip"')
    expect(investigationReports.get('investigation-1')).toContain('legacy-unverified')
    expect(investigationReports.get('investigation-7')).toContain('descriptive-contrast')
    expect(investigationReports.get('investigation-8')).toContain('conditional-descriptive-result')
  })

  it('shows Investigation 1 historical and subsequent P1.41 verification statuses separately', () => {
    const html = render()
    const entry = html.split('<article class="inv-portfolio-entry">')
      .find((fragment) => fragment.includes('Investigation 1'))
    const subsequent = entry?.match(/<div class="inv-portfolio-subsequent">([\s\S]*?)<\/div>/)?.[1]
    expect(subsequent).toBeDefined()
    expect(subsequent).toContain('Historical status:')
    expect(subsequent).toContain('legacy-unverified')
    expect(subsequent).toContain('Subsequent verification:')
    expect(subsequent).toContain('P1.41')
    expect(subsequent).toContain('status-pass')
    expect(subsequent).toContain('independently reproduced the registered beryl Si–O finding')
    expect(subsequent).toContain('not experimental replication, statistical significance or causal validation')
    expect(subsequent).toContain('portfolio-subsequent-report-investigation-1')
    expect(subsequent).toContain('Independent Verification of Investigation 1')
  })

  it('keeps reproducibility, evidence and statistical uncertainty distinct', () => {
    const html = render()
    expect(html).toContain('Reproducibility')
    expect(html).toContain('Scientific evidence')
    expect(html).toContain('Statistical uncertainty')
    expect(html).toContain('not scientific uncertainties')
    expect(html).toContain('Covariance')
    expect(html).toContain('Symmetry copies are not independent observations')
  })

  it('adds the portfolio and synthesis to the existing Investigation page without replacing sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Evidence ledger &amp; reproducibility')
    expect(html).toContain('Scientific investigation synthesis')
    expect(html).toContain('P1.39')
    expect(html).toContain('NO-GO')
    expect(html).toContain('Pre-registered comparisons')
    expect(html).toContain('Investigation 8')
    expect(html).toContain('Site symmetry vs. polyhedral distortion')
  })
})
