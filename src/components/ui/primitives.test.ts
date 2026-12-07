import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Formula } from './primitives'
import {
  buildBerylRecord,
  buildCalciteRecord,
  buildGypsumRecord,
  buildHaliteRecord,
  buildQuartzRecord,
  buildRutileRecord,
} from '../../data/library'

const markup = (formula: string, className?: string) =>
  renderToStaticMarkup(createElement(Formula, className ? { formula, className } : { formula }))

// The displayed text must be the stored formula, character for character. This is
// the general invariant: Formula is a renderer, not a composition calculator.
const text = (formula: string) => markup(formula).replace(/<[^>]*>/g, '')

describe('Formula renders the stored conventional formula', () => {
  it('renders every bundled mineral exactly as its record stores it', () => {
    for (const record of [
      buildQuartzRecord(),
      buildHaliteRecord(),
      buildCalciteRecord(),
      buildBerylRecord(),
      buildRutileRecord(),
      buildGypsumRecord(),
    ]) {
      expect(text(record.formula), record.id).toBe(record.formula)
    }
  })

  it('renders gypsum as the hydrate CaSO4·2H2O, not the merged composition CaSO6H4', () => {
    const html = markup('CaSO4·2H2O')
    expect(text('CaSO4·2H2O')).toBe('CaSO4·2H2O')
    expect(html).toContain('O<sub>4</sub>')
    expect(html).toContain('·2')
    expect(html).toContain('H<sub>2</sub>')
    expect(html).not.toContain('O<sub>6</sub>')
    expect(html).not.toContain('H<sub>4</sub>')
  })

  it('subscripts the five non-hydrate bundled formulas conventionally', () => {
    expect(markup('SiO2')).toContain('O<sub>2</sub>')
    expect(markup('TiO2')).toContain('O<sub>2</sub>')
    expect(markup('CaCO3')).toContain('O<sub>3</sub>')
    expect(markup('NaCl')).not.toContain('<sub>')
    const beryl = markup('Be3Al2Si6O18')
    expect(beryl).toContain('Be<sub>3</sub>')
    expect(beryl).toContain('Al<sub>2</sub>')
    expect(beryl).toContain('Si<sub>6</sub>')
    expect(beryl).toContain('O<sub>18</sub>')
  })

  it('keeps the formula class and any caller class', () => {
    expect(markup('SiO2')).toContain('class="formula')
    expect(markup('SiO2', 'info-formula')).toContain('info-formula')
    expect(markup('CaSO4·2H2O', 'chem-formula')).toContain('chem-formula')
  })

  it('renders bracket groups with the multiplier on the closing bracket', () => {
    expect(text('Ca(OH)2')).toBe('Ca(OH)2')
    expect(markup('Ca(OH)2')).toContain(')<sub>2</sub>')
    expect(text('CaMg(CO3)2')).toBe('CaMg(CO3)2')
  })

  it('falls back to the raw string when there is no element symbol', () => {
    expect(markup('not a formula')).toBe('<span class="">not a formula</span>')
    expect(markup('')).toBe('<span class=""></span>')
    expect(markup('not a formula', 'info-formula')).toBe(
      '<span class="info-formula">not a formula</span>',
    )
  })

  it('renders the planned roadmap formulas unchanged', () => {
    for (const f of ['FeS2', 'CaF2', 'Al2O3']) expect(text(f)).toBe(f)
    expect(markup('Al2O3')).toContain('O<sub>3</sub>')
  })
})