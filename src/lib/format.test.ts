import { describe, expect, it } from 'vitest'
import { parseFormula } from './chemistry'
import { fmtSu, formulaTokens } from './format'

describe('formulaTokens — display tokenizer preserves the written formula', () => {
  it('subscripts a simple oxide without reordering it', () => {
    expect(formulaTokens('SiO2')).toEqual([{ text: 'Si' }, { text: 'O', sub: '2' }])
    expect(formulaTokens('TiO2')).toEqual([{ text: 'Ti' }, { text: 'O', sub: '2' }])
  })

  it('leaves a 1:1 salt without subscripts', () => {
    expect(formulaTokens('NaCl')).toEqual([{ text: 'Na' }, { text: 'Cl' }])
  })

  it('keeps multi-element order and multi-digit counts', () => {
    expect(formulaTokens('Be3Al2Si6O18')).toEqual([
      { text: 'Be', sub: '3' },
      { text: 'Al', sub: '2' },
      { text: 'Si', sub: '6' },
      { text: 'O', sub: '18' },
    ])
    expect(formulaTokens('CaCO3')).toEqual([
      { text: 'Ca' },
      { text: 'C' },
      { text: 'O', sub: '3' },
    ])
  })

  it('keeps a hydrate dot and its coefficient as written, not merged into the oxide', () => {
    expect(formulaTokens('CaSO4·2H2O')).toEqual([
      { text: 'Ca' },
      { text: 'S' },
      { text: 'O', sub: '4' },
      { text: '·2' },
      { text: 'H', sub: '2' },
      { text: 'O' },
    ])
  })

  // An ASCII dot between digits is genuinely ambiguous: it can be a decimal
  // point or a CIF-style hydrate separator. Both readers resolve it as a decimal
  // point, so display and composition never disagree. No bundled record uses
  // this form — the stored hydrate notation is '·', handled above.
  it('reads an ASCII dot inside a count as a decimal point, exactly as the composition parser does', () => {
    expect(formulaTokens('CaSO4.2H2O')).toEqual([
      { text: 'Ca' },
      { text: 'S' },
      { text: 'O', sub: '4.2' },
      { text: 'H', sub: '2' },
      { text: 'O' },
    ])
    expect(parseFormula('CaSO4.2H2O')).toContainEqual({ element: 'O', count: 5.2 })
  })

  it('loses no characters even for the ambiguous ASCII dot form', () => {
    const rendered = formulaTokens('CaSO4.2H2O')
      .map((t) => t.text + (t.sub ?? ''))
      .join('')
    expect(rendered).toBe('CaSO4.2H2O')
  })

  it('keeps a hydrate coefficient of 1 implicit', () => {
    expect(formulaTokens('CaSO4·H2O')).toEqual([
      { text: 'Ca' },
      { text: 'S' },
      { text: 'O', sub: '4' },
      { text: '·' },
      { text: 'H', sub: '2' },
      { text: 'O' },
    ])
  })

  it('subscripts a bracket group multiplier on the closing bracket', () => {
    expect(formulaTokens('Ca(OH)2')).toEqual([
      { text: 'Ca' },
      { text: '(' },
      { text: 'O' },
      { text: 'H' },
      { text: ')', sub: '2' },
    ])
    expect(formulaTokens('CaMg(CO3)2')).toEqual([
      { text: 'Ca' },
      { text: 'Mg' },
      { text: '(' },
      { text: 'C' },
      { text: 'O', sub: '3' },
      { text: ')', sub: '2' },
    ])
  })

  it('preserves fractional counts used by mixed-occupancy sites', () => {
    expect(formulaTokens('K0.5Na0.5AlSi3O8')).toEqual([
      { text: 'K', sub: '0.5' },
      { text: 'Na', sub: '0.5' },
      { text: 'Al' },
      { text: 'Si', sub: '3' },
      { text: 'O', sub: '8' },
    ])
  })

  it('returns no tokens when there is no element symbol, so the caller can fall back', () => {
    expect(formulaTokens('')).toEqual([])
    expect(formulaTokens('123')).toEqual([])
    expect(formulaTokens('???')).toEqual([])
  })

  it('never merges a repeated element, unlike the composition parser', () => {
    const tokens = formulaTokens('CaSO4·2H2O')
    expect(tokens.filter((t) => t.text === 'O')).toHaveLength(2)
    expect(tokens.map((t) => t.text).join('')).toContain('·2')
  })
})
describe('fmtSu — reported e.s.d. display', () => {
  it('renders deposited parenthetical e.s.d.s as plain decimals, never exponent notation', () => {
    expect(fmtSu(0.000029)).toBe('0.000029')
    expect(fmtSu(0.00011)).toBe('0.00011')
    expect(fmtSu(0.0026)).toBe('0.0026')
    expect(fmtSu(0.02)).toBe('0.02')
    expect(fmtSu(0.0000008)).toBe('0.0000008')
  })

  it('keeps every deposited digit of the uncertainty', () => {
    expect(fmtSu(0.00016)).toBe('0.00016')
    expect(fmtSu(0.0005)).toBe('0.0005')
    expect(fmtSu(0.0003)).toBe('0.0003')
    expect(fmtSu(0.019)).toBe('0.019')
  })

  it('reports absence as unavailable, never as zero', () => {
    expect(fmtSu(null)).toBe('—')
    expect(fmtSu(undefined)).toBe('—')
    expect(fmtSu(Number.NaN)).toBe('—')
  })

  it('preserves an explicitly deposited zero e.s.d.', () => {
    expect(fmtSu(0)).toBe('0')
  })
})
