import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { buildBerylRecord, buildGrossularRecord } from '../../data/library'
import {
  BERYL_GROSSULAR_ALO6_LIMITATIONS,
  BERYL_GROSSULAR_ALO6_REGISTRATION,
  evaluateBerylGrossularAlo6Contrast,
  type BerylGrossularAlo6Result,
} from '../../lib/berylGrossularAlo6Contrast'
import {
  BerylGrossularAlo6Investigation,
  BerylGrossularAlo6ResultView,
} from './BerylGrossularAlo6Investigation'
import { InvestigationPage } from './InvestigationPage'

async function result(): Promise<Extract<BerylGrossularAlo6Result, { status: 'evaluable' }>> {
  const value = await evaluateBerylGrossularAlo6Contrast([buildBerylRecord(), buildGrossularRecord()])
  if (value.status !== 'evaluable') throw new Error(value.reason)
  return value
}

function render(value: BerylGrossularAlo6Result) {
  return renderToStaticMarkup(createElement(BerylGrossularAlo6ResultView, { result: value }))
}

describe('BerylGrossularAlo6ResultView', () => {
  it('discloses the fixed question, source conditions and observation unit', async () => {
    const html = render(await result())
    expect(html).toContain('Investigation 7')
    expect(html).toContain('beryl-grossular-alo6-title')
    expect(html).toContain('How do the beryl and grossular AlO6 sites compare')
    for (const source of BERYL_GROSSULAR_ALO6_REGISTRATION) {
      expect(html).toContain(source.sha256)
      expect(html).toContain(`COD ${source.codId}`)
      expect(html).toContain(`AMCSD ${source.amcsdId}`)
      expect(html).toContain(source.temperature)
      expect(html).toContain(source.pressure)
    }
    expect(html).toContain('One crystallographic AlO6 site per structure')
    expect(html).toContain('not independent observations')
    expect(html).toContain('σ² primary')
  })

  it('shows all supporting geometry and signed grossular-minus-beryl contrasts', async () => {
    const value = await result()
    const html = render(value)
    for (const sample of value.samples) {
      expect(html).toContain(`${sample.name} · ${sample.siteLabel}`)
      expect(html).toContain('Six Al–O bond lengths')
      expect(html).toContain('Twelve O–Al–O cis angles')
      expect(html).toContain(sample.shellVolume.toFixed(9))
      expect(html).toContain(sample.metrics.referenceDistance!.toFixed(9))
      for (const bond of sample.bonds) expect(html).toContain(bond.length.toFixed(6))
      for (const angle of sample.angles) expect(html).toContain(angle.degrees.toFixed(6))
    }
    expect(html).toContain('Grossular − beryl')
    expect(html).toContain('Primary')
    expect(html).toContain('Secondary')
    expect(html).toContain('No composite score')
    expect(html.toLowerCase()).not.toContain('overall score')
  })

  it('derives the conclusion label from the supplied valid contrast set', async () => {
    const value = structuredClone(await result())
    value.conclusion = 'mixed-outcome'
    value.interpretation = 'Mixed descriptive outcome: the non-tie metric contrasts have opposite signs.'
    const html = render(value)
    expect(html).toContain('Mixed outcome')
    expect(html).toContain(value.interpretation.replaceAll("'", '&#x27;'))
  })

  it('keeps a valid non-tie visible when fixed decimals would round it to zero', async () => {
    const value = structuredClone(await result())
    value.metrics[0].difference = 1.1e-8
    value.metrics[0].berylValue = 0
    value.metrics[0].grossularValue = 1.1e-8
    value.metrics[0].ordering = 'grossular'
    value.metrics[0].withinTolerance = false
    value.conclusion = 'descriptive-contrast'
    value.interpretation = 'Descriptive contrast with a nonzero σ² difference.'
    const html = render(value)
    expect(html).toContain('+1.1000e-8')
    expect(html).not.toContain('>+0.000000<')
  })

  it('shows a refusal state without partial metric values', () => {
    const html = render({
      status: 'not-evaluable',
      question: 'How do the beryl and grossular AlO6 sites compare in Baur distortion Δ, quadratic elongation λ and angular variance σ²?',
      reason: 'Grossular raw CIF hash mismatch.',
      conclusion: 'not-evaluable',
      interpretation: 'Not evaluable: Grossular raw CIF hash mismatch.',
      samples: [],
      metrics: [],
    })
    expect(html).toContain('Not evaluable')
    expect(html).toContain('Grossular raw CIF hash mismatch.')
    expect(html).not.toContain('Grossular − beryl')
  })

  it('shows method, invariance, frozen tolerances and every limitation', async () => {
    const value = await result()
    const html = render(value)
    for (const limitation of BERYL_GROSSULAR_ALO6_LIMITATIONS) {
      expect(html).toContain(limitation.replaceAll("'", '&#x27;'))
    }
    expect(html).toContain('1×1×1')
    expect(html).toContain('2×2×2')
    expect(html).toContain('1.000e-8')
    expect(html).toContain('1.000e-10')
    expect(html).toContain('topology')
  })
})

describe('Investigation 7 registration', () => {
  it('renders its heading while the asynchronous analysis is pending', () => {
    const html = renderToStaticMarkup(createElement(BerylGrossularAlo6Investigation))
    expect(html).toContain('Investigation 7')
    expect(html).toContain('beryl-grossular-alo6-title')
  })

  it('registers Investigation 7 without replacing the earlier six sections', () => {
    const html = renderToStaticMarkup(createElement(InvestigationPage))
    expect(html).toContain('Eight coordinate-derived investigations')
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) expect(html).toContain(`Investigation ${number}`)
    expect(html).toContain('Beryl–grossular AlO6 point-estimate contrast')
  })
})
