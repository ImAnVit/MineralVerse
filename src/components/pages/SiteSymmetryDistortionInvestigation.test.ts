import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildForsteriteRecord,
  buildGrossularRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildPyriteRecord,
  buildQuartzRecord,
  buildRutileRecord,
} from '../../data/library'
import {
  SITE_SYMMETRY_DISTORTION_LIMITATIONS,
  SITE_SYMMETRY_DISTORTION_REGISTRATION,
  evaluateSiteSymmetryDistortion,
  type SiteSymmetryDistortionResult,
} from '../../lib/siteSymmetryDistortion'
import { InvestigationPage } from './InvestigationPage'
import {
  SiteSymmetryDistortionInvestigation,
  SiteSymmetryDistortionResultView,
} from './SiteSymmetryDistortionInvestigation'

function records() {
  return [
    buildQuartzRecord(), buildHaliteRecord(), buildCalciteRecord(), buildBerylRecord(),
    buildRutileRecord(), buildGypsumRecord(), buildPyriteRecord(), buildForsteriteRecord(),
    buildGrossularRecord(),
  ]
}

async function result(): Promise<SiteSymmetryDistortionResult> {
  return evaluateSiteSymmetryDistortion(records())
}

function render(value: SiteSymmetryDistortionResult): string {
  return renderToStaticMarkup(createElement(SiteSymmetryDistortionResultView, { result: value }))
}

describe('SiteSymmetryDistortionResultView', () => {
  it('discloses the fixed question, corpus and observation unit', async () => {
    const value = await result()
    const html = render(value)
    expect(html).toContain('Investigation 8')
    expect(html).toContain('site-symmetry-distortion-title')
    expect(html).toContain('chemically and coordinationally comparable sites')
    expect(html).toContain('One crystallographic asymmetric site')
    expect(html).toContain('symmetry copies are not independent observations')
    expect(html).toContain('33 asymmetric sites, 21 eligible observations and 12 explicit exclusions')
    for (const source of SITE_SYMMETRY_DISTORTION_REGISTRATION) expect(html).toContain(source.sha256)
  })

  it('shows separate Δ, λ and σ² values with trigonal λ not applicable', async () => {
    const value = await result()
    if (value.status !== 'evaluable') throw new Error(value.reason)
    const html = render(value)
    for (const site of value.eligibleObservations) {
      expect(html).toContain(`${site.mineralName}`)
      expect(html).toContain(`${site.siteLabel} · ${site.siteIndex}`)
      expect(html).toContain(site.symmetry.classification!)
      expect(html).toContain(site.metrics!.delta.toFixed(9))
      expect(html).toContain(site.metrics!.sigma2.toFixed(9))
      if (site.metrics!.lambda !== null) expect(html).toContain(site.metrics!.lambda.toFixed(12))
    }
    expect(html).toContain('not applicable, not zero')
    expect(html).toContain('No composite score')
  })

  it('shows chemistry strata, sample sizes, class ranges and the registered verdict', async () => {
    const value = await result()
    const html = render(value)
    expect(html).toContain('CONDITIONAL GO')
    expect(html).toContain('tetrahedral|Si|O4')
    expect(html).toContain('octahedral|Al|O6')
    expect(html).toContain('octahedral|Mg|O6')
    expect(html).toContain('Separate metric ranges by symmetry class')
    expect(html).toContain('Metric ordering')
    expect(html).toContain('Same-class cross-mineral variation')
    expect(html).toContain('does not establish a monotonic relationship')
  })

  it('lists every excluded site and reason without fabricated metrics', async () => {
    const value = await result()
    if (value.status !== 'evaluable') throw new Error(value.reason)
    const html = render(value)
    expect(value.exclusions).toHaveLength(12)
    for (const site of value.exclusions) {
      expect(html).toContain(`${site.siteLabel} · ${site.siteIndex}`)
      expect(html).toContain(site.exclusionReasons[0])
    }
    expect(html).toContain('no fabricated values')
  })

  it('shows a refusal state without partial observations', async () => {
    const value = await evaluateSiteSymmetryDistortion([buildQuartzRecord()])
    const html = render(value)
    expect(html).toContain('NOT EVALUABLE')
    expect(html).toContain('Missing frozen source records')
    expect(html).not.toContain('Eligible site observations')
  })

  it('shows all registered limitations and the independent verification command', async () => {
    const html = render(await result())
    for (const limitation of SITE_SYMMETRY_DISTORTION_LIMITATIONS) expect(html).toContain(limitation)
    expect(html).toContain('npm run verify:p1.38')
    expect(html).toContain('PASS with zero discrepancies')
  })
})

describe('Investigation 8 registration', () => {
  it('renders its heading while the asynchronous analysis is pending', () => {
    const html = renderToStaticMarkup(createElement(SiteSymmetryDistortionInvestigation))
    expect(html).toContain('Investigation 8')
    expect(html).toContain('site-symmetry-distortion-title')
  })

  it('adds Investigation 8 without replacing the earlier sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Eight coordinate-derived investigations')
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) expect(html).toContain(`Investigation ${number}`)
    expect(html).toContain('Site symmetry vs. polyhedral distortion')
  })
})
