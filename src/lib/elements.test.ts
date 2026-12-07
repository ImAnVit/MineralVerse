import { describe, expect, it } from 'vitest'
import { ELEMENTS, elementInfo, KNOWN_ELEMENTS, molarMass } from './chemistry'

describe('element coverage', () => {
  it('has all 118 elements with sequential Z and positive mass', () => {
    for (let z = 1; z <= 118; z++) {
      const e = Object.values(ELEMENTS).find(
        (x) => x.z === z && x.symbol.length <= 2 && !['D', 'T'].includes(x.symbol),
      )
      expect(e, `Z=${z}`).toBeTruthy()
      expect(e!.mass).toBeGreaterThan(0)
    }
    expect(KNOWN_ELEMENTS.has('Be')).toBe(true)
  })
  it('key atomic weights match IUPAC 2021', () => {
    expect(elementInfo('H').mass).toBeCloseTo(1.008, 3)
    expect(elementInfo('Be').mass).toBeCloseTo(9.0122, 3)
    expect(elementInfo('O').mass).toBeCloseTo(15.999, 3)
    expect(elementInfo('U').mass).toBeCloseTo(238.029, 2)
  })
  it('flags radioactive elements and never uses zero mass', () => {
    expect(elementInfo('Tc').radioactive).toBe(true)
    expect(elementInfo('Tc').mass).toBeGreaterThan(0)
    expect(elementInfo('U').radioactive).toBe(true)
    expect(elementInfo('O').radioactive).toBe(false)
  })
  it('handles hydrogen isotopes D and T', () => {
    expect(elementInfo('D').z).toBe(1)
    expect(elementInfo('D').mass).toBeCloseTo(2.0141, 3)
    expect(molarMass('D2O')).toBeCloseTo(20.027, 2)
    expect(elementInfo('T').radioactive).toBe(true)
  })
  it('throws on unknown symbols instead of zero-mass fallback', () => {
    expect(() => elementInfo('Xx')).toThrow(/unknown element/i)
    expect(() => molarMass('Xx2')).toThrow(/unknown element/i)
  })
  it('preserves the original 42 entries exactly (quartz unchanged)', () => {
    expect(elementInfo('Si').covalentRadius).toBe(1.11)
    expect(elementInfo('O').covalentRadius).toBe(0.66)
    expect(elementInfo('Si').mass).toBe(28.085)
  })
})