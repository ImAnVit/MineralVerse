import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SiOConnectivityDistortionInvestigation } from './SiOConnectivityDistortionInvestigation'
import { InvestigationPage } from './InvestigationPage'
import {
  buildBerylRecord,
  buildForsteriteRecord,
  buildGrossularRecord,
  buildQuartzRecord,
} from '../../data/library'
import { SIO_REGISTERED_SAMPLES } from '../../lib/sioConnectivityDistortion'

const analysisMock = vi.hoisted(() => ({ evaluate: vi.fn() }))

vi.mock('../../lib/sioConnectivityDistortion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/sioConnectivityDistortion')>()
  analysisMock.evaluate.mockImplementation(actual.evaluateSiOConnectivityDistortion)
  return { ...actual, evaluateSiOConnectivityDistortion: analysisMock.evaluate }
})

function renderInvestigation(): string {
  return renderToStaticMarkup(createElement(SiOConnectivityDistortionInvestigation))
}

describe('SiOConnectivityDistortionInvestigation', () => {
  it('discloses the registered question, fixed sample and source identities', () => {
    const html = renderInvestigation()
    expect(html).toContain('Investigation 4')
    expect(html).toContain('Si–O connectivity versus tetrahedral distortion')
    expect(html).toContain('Among the four curated SiO4 tetrahedra')
    expect(html).toContain('n = 4 structures')
    for (const sample of SIO_REGISTERED_SAMPLES) {
      expect(html).toContain(sample.name)
      expect(html).toContain(sample.codId)
      expect(html).toContain(sample.amcsdId)
      expect(html).toContain(sample.sha256)
    }
    expect(html).toContain('one crystallographic Si site per mineral')
  })

  it('shows independent metrics, metric outcomes and the overall result', () => {
    const html = renderInvestigation()
    expect(html).toContain('Baur distortion Δ')
    expect(html).toContain('Quadratic elongation λ')
    expect(html).toContain('Angle variance σ²')
    expect(html).toContain('Supported')
    expect(html).toContain('Not supported')
    expect(html).toContain('1×1×1')
    expect(html).toContain('2×2×2')
    expect(html).toContain('No composite score')
  })

  it('derives the interpretation from a valid non-supported result and nonzero invariance differences', async () => {
    const analysis = await vi.importActual<typeof import('../../lib/sioConnectivityDistortion')>('../../lib/sioConnectivityDistortion')
    const result = analysis.evaluateSiOConnectivityDistortion([
      buildQuartzRecord(),
      buildBerylRecord(),
      buildForsteriteRecord(),
      buildGrossularRecord(),
    ])
    if (result.status !== 'evaluable') throw new Error(result.reason)
    const modified = structuredClone(result)
    const lambda = modified.metrics.find((metric) => metric.id === 'quadraticElongation')!
    lambda.status = 'not supported'
    lambda.separations[1].separated = false
    lambda.values.find((value) => value.id === 'beryl')!.value = 2
    modified.samples.find((sample) => sample.id === 'beryl')!.metrics.quadraticElongation = 2
    modified.overall = 'not supported'
    modified.conclusion = 'Not supported within this frozen four-structure sample.'
    modified.periodicInvariance.maximumAbsoluteDifferences.angleVarianceDegreesSquared = 1e-9
    analysisMock.evaluate.mockReturnValueOnce(modified)

    const html = renderInvestigation()
    expect(html).toContain('Not supported within this frozen four-structure sample')
    expect(html).toContain('λ strictly separates 4→2 but does not strictly separate 2→0')
    expect(html).not.toContain('λ and σ² order the categories')
    expect(html).not.toContain('maximum absolute difference is zero for every checked quantity')
    expect(html).toContain('angle variance (°²) 1.000e-9')
  })

  it('registers Investigation 4 on the existing page without replacing earlier sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Eight coordinate-derived investigations')
    expect(html).toContain('Investigation 1')
    expect(html).toContain('Investigation 2')
    expect(html).toContain('Investigation 3')
    expect(html).toContain('Investigation 4')
  })

  it('shows every bond and angle plus the registered limitations', () => {
    const html = renderInvestigation()
    expect(html).toContain('Four Si–O bond lengths')
    expect(html).toContain('Six O–Si–O angles')
    expect(html).toContain('Bond-length statistics')
    expect(html).toContain('Angle statistics')
    expect(html).toContain('There are two structures in the isolated-tetrahedron category')
    expect(html).toContain('coordinate covariance')
    expect(html).toContain('not causal')
  })
})
