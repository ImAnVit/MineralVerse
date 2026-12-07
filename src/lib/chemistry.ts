export interface ElementInfo {
  symbol: string
  name: string
  z: number
  mass: number
  covalentRadius: number
  vdwRadius: number
  electronegativity: number | null
  jmol: string
  mineralverse: string
  publication: string
  radioactive: boolean
  massSource: 'standard' | 'isotope' | 'estimate'
  radiiEstimated: boolean
}

// Full periodic table (Z = 1-118) plus hydrogen isotopes D and T lives in
// elements.data.ts. Standard atomic weights: IUPAC/CIAAW (2021). The original
// 42 entries keep Cordero (2008) covalent radii, Bondi (1964) van der Waals
// radii and Jmol colours; new elements carry sourced radii/colours flagged via
// radiiEstimated when no published value exists (display-only, never in mass).
import { ELEMENT_TABLE } from './elements.data'

export const ELEMENTS: Record<string, ElementInfo> = Object.fromEntries(
  ELEMENT_TABLE.map((e) => [e.symbol, e]),
)

export const KNOWN_ELEMENTS = new Set(Object.keys(ELEMENTS))

export function elementInfo(symbol: string): ElementInfo {
  const e = ELEMENTS[symbol]
  if (!e) throw new Error(`Unknown element symbol: "${symbol}"`)
  return e
}

export type PaletteId = 'jmol' | 'mineralverse' | 'publication'

export function elementColor(symbol: string, palette: PaletteId): string {
  const e = elementInfo(symbol)
  return e[palette]
}

export interface FormulaPart {
  element: string
  count: number
}

export function parseFormula(formula: string): FormulaPart[] {
  const clean = formula.replace(/\s+/g, '')
  const parts: FormulaPart[] = []
  let i = 0

  const readCount = (): number => {
    let num = ''
    while (i < clean.length && /[0-9.]/.test(clean[i])) num += clean[i++]
    return num ? parseFloat(num) : 1
  }

  const readGroup = (depth: number): FormulaPart[] => {
    const acc: FormulaPart[] = []
    while (i < clean.length) {
      const ch = clean[i]
      if (ch === '(' || ch === '[') {
        i++
        const inner = readGroup(depth + 1)
        const mult = readCount()
        for (const p of inner) acc.push({ element: p.element, count: p.count * mult })
      } else if (ch === ')' || ch === ']') {
        i++
        return acc
      } else if (/[A-Z]/.test(ch)) {
        let sym = ch
        i++
        if (i < clean.length && /[a-z]/.test(clean[i])) sym += clean[i++]
        const count = readCount()
        acc.push({ element: sym, count })
      } else if (ch === '·' || ch === '.') {
        i++
        let num = ''
        while (i < clean.length && /[0-9]/.test(clean[i])) num += clean[i++]
        const mult = num ? parseInt(num, 10) : 1
        const rest = readGroup(depth)
        for (const p of rest) acc.push({ element: p.element, count: p.count * mult })
        return acc
      } else {
        i++
      }
    }
    return acc
  }

  const raw = readGroup(0)
  const merged = new Map<string, number>()
  for (const p of raw) merged.set(p.element, (merged.get(p.element) ?? 0) + p.count)
  for (const [element, count] of merged) parts.push({ element, count })
  return parts
}

export function molarMass(formula: string): number {
  return parseFormula(formula).reduce(
    (sum, p) => sum + p.count * elementInfo(p.element).mass,
    0,
  )
}

export function weightFractions(formula: string): { element: string; fraction: number }[] {
  const total = molarMass(formula)
  if (total <= 0) return []
  return parseFormula(formula).map((p) => ({
    element: p.element,
    fraction: (p.count * elementInfo(p.element).mass) / total,
  }))
}

export function canonicalFormula(formula: string): string {
  const parts = parseFormula(formula)
  if (parts.length === 0) return formula
  const ordered = [...parts].sort((a, b) => {
    const ea = elementInfo(a.element).electronegativity ?? 99
    const eb = elementInfo(b.element).electronegativity ?? 99
    return ea - eb
  })
  return ordered
    .map((p) => (p.count !== 1 ? `${p.element}${p.count}` : p.element))
    .join('')
}

export function elementCountsFromAtoms(
  atoms: { element: string }[],
): { element: string; count: number }[] {
  const m = new Map<string, number>()
  for (const a of atoms) m.set(a.element, (m.get(a.element) ?? 0) + 1)
  return [...m.entries()].map(([element, count]) => ({ element, count }))
}