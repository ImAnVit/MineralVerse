import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildBerylRecord } from '../../data/library'
import {
  BERYL_BE_SI_LIMITATIONS,
  BERYL_BE_SI_REGISTRATION,
  evaluateBerylBeSiDistortion,
  type BerylBeSiDistortionResult,
} from '../../lib/berylBeSiDistortion'
import {
  BerylBeSiDistortionInvestigation,
  BerylBeSiDistortionResultView,
} from './BerylBeSiDistortionInvestigation'
import { InvestigationPage } from './InvestigationPage'

async function result(): Promise<Extract<BerylBeSiDistortionResult, { status: 'evaluable' }>> {
  const evaluated = await evaluateBerylBeSiDistortion([buildBerylRecord()])
  if (evaluated.status !== 'evaluable') throw new Error(evaluated.reason)
  return evaluated
}

function render(value: BerylBeSiDistortionResult): string {
  return renderToStaticMarkup(createElement(BerylBeSiDistortionResultView, { result: value }))
}

describe('BerylBeSiDistortionResultView', () => {
  it('discloses the fixed question, CIF identity, hash and observation unit', async () => {
    const html = render(await result())
    expect(html).toContain('Investigation 5')
    expect(html).toContain('Beryl BeO4 versus SiO4 distortion')
    expect(html).toContain('How do BeO4 and SiO4 tetrahedra in beryl differ')
    expect(html).toContain('COD 9001018')
    expect(html).toContain('AMCSD 0001040')
    expect(html).toContain(BERYL_BE_SI_REGISTRATION.sha256)
    expect(html).toContain('Two crystallographic tetrahedra')
  })

  it('shows all four bonds, six angles, statistics and metrics for each tetrahedron', async () => {
    const value = await result()
    const html = render(value)
    for (const sample of value.samples) {
      expect(html).toContain(`${sample.polyhedron} · ${sample.siteLabel}`)
      expect(html).toContain(`Four ${sample.element}–O bond lengths`)
      expect(html).toContain(`Six O–${sample.element}–O angles`)
      expect(html).toContain('Bond-length statistics')
      expect(html).toContain('Angle statistics')
      for (const bond of sample.bonds) expect(html).toContain(bond.label)
      for (const angle of sample.angles) expect(html).toContain(angle.degrees.toFixed(6))
    }
    expect(html).toContain('Baur distortion Δ')
    expect(html).toContain('Quadratic elongation λ')
    expect(html).toContain('Angle variance σ²')
    expect(html).toContain('BeO4')
    expect(html).toContain('SiO4')
  })

  it('reports the computed metric disagreement without a composite score', async () => {
    const value = await result()
    const html = render(value)
    expect(value.metrics.map((metric) => metric.moreDistorted)).toEqual(['SiO4', 'BeO4', 'BeO4'])
    expect(html).toContain('Metric disagreement')
    expect(html).toContain('The metrics disagree on relative distortion')
    expect(html).toContain('radial bond-length distortion')
    expect(html).toContain('angular distortion')
    expect(html).toContain('No composite score')
    expect(html.toLowerCase()).not.toContain('overall score')
  })

  it('derives the narrative and periodic differences from the supplied valid result', async () => {
    const value = structuredClone(await result())
    value.metrics[0].moreDistorted = 'BeO4'
    value.metricOrderings = ['BeO4', 'BeO4', 'BeO4']
    value.metricsDisagree = false
    value.overall = 'agreement'
    value.interpretation = 'All three metrics identify BeO4 in this alternate valid result.'
    value.periodicInvariance.maximumAbsoluteDifferences.angleVarianceDegreesSquared = 1e-9
    const html = render(value)
    expect(html).toContain('Metric agreement')
    expect(html).toContain('All three metrics identify BeO4')
    expect(html).not.toContain('The metrics disagree on relative distortion')
    expect(html).toContain('angle variance (°²) 1.000e-9')
  })

  it('shows a refusal state rather than partial results when validation fails', async () => {
    const html = render({
      status: 'not-evaluable',
      reason: 'Frozen beryl CIF hash mismatch.',
      overall: 'not evaluable',
      interpretation: 'Not evaluable: Frozen beryl CIF hash mismatch.',
    })
    expect(html).toContain('Not evaluable')
    expect(html).toContain('Frozen beryl CIF hash mismatch.')
    expect(html).not.toContain('Four Be–O bond lengths')
  })

  it('states all registered limitations and both bond cutoffs', async () => {
    const value = await result()
    const html = render(value)
    for (const limitation of BERYL_BE_SI_LIMITATIONS) {
      expect(html).toContain(limitation.replaceAll("'", '&#x27;'))
    }
    expect(html).toContain(value.bondCutoffs.beO.toFixed(4))
    expect(html).toContain(value.bondCutoffs.siO.toFixed(4))
    expect(html).toContain('1×1×1')
    expect(html).toContain('2×2×2')
  })
})

describe('Investigation 5 registration', () => {
  it('renders its registered heading while the asynchronous analysis is pending', () => {
    const html = renderToStaticMarkup(createElement(BerylBeSiDistortionInvestigation))
    expect(html).toContain('Investigation 5')
    expect(html).toContain('beryl-be-si-title')
  })

  it('registers Investigation 5 on the existing page without replacing earlier sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Eight coordinate-derived investigations')
    for (const number of [1, 2, 3, 4, 5, 6, 7]) expect(html).toContain(`Investigation ${number}`)
    expect(html).toContain('Beryl BeO4 versus SiO4 distortion')
  })
})
