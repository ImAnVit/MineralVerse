export function fmt(n: number | null | undefined, digits = 3): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return n.toFixed(digits).replace(/\.?0+$/, (m) => (m.includes('.') ? '' : m))
}

export function fmtFixed(n: number | null | undefined, digits = 3): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—'
  return n.toFixed(digits)
}

export function fmtRange(min: number, max: number, digits = 3): string {
  return `${fmtFixed(min, digits)}–${fmtFixed(max, digits)}`
}

// e.s.d.s are small exact decimals; toPrecision would turn 0.000029 into
// exponential notation, so render with enough fixed decimals to keep every
// deposited digit.
export function fmtSu(su: number | null | undefined): string {
  if (su === null || su === undefined || !Number.isFinite(su)) return '—'
  if (su === 0) return '0'
  const magnitude = Math.abs(su)
  const decimals = Math.min(20, Math.ceil(-Math.log10(magnitude)) + 1)
  return magnitude.toFixed(decimals).replace(/0+$/, '').replace(/\.$/, '')
}

export function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻',
}

export function superscript(s: string): string {
  return s
    .split('')
    .map((c) => SUPERSCRIPTS[c] ?? c)
    .join('')
}

export function prettySpaceGroup(name: string): string {
  return name
    .replace(/\s+/g, ' ')
    .replace(/([0-9])([1-6])(?=\s|$)/g, '$1<sub>$2</sub>')
}

export interface FormulaToken {
  text: string
  sub?: string
}

const TOKEN_START = /[A-Z()[\]·.]/

// Display tokenizer. parseFormula is the composition parser: it expands hydrate
// coefficients and merges repeated elements, which is right for molar mass and
// wrong for rendering. This keeps the formula exactly as written.
export function formulaTokens(formula: string): FormulaToken[] {
  const tokens: FormulaToken[] = []
  let i = 0
  let sawElement = false

  const readCount = (): string | undefined => {
    let num = ''
    while (i < formula.length && /[0-9.]/.test(formula[i])) num += formula[i++]
    return num || undefined
  }

  while (i < formula.length) {
    const ch = formula[i]
    if (/[A-Z]/.test(ch)) {
      let sym = ch
      i++
      if (i < formula.length && /[a-z]/.test(formula[i])) sym += formula[i++]
      const sub = readCount()
      tokens.push(sub === undefined ? { text: sym } : { text: sym, sub })
      sawElement = true
    } else if (ch === '(' || ch === '[' || ch === ')' || ch === ']') {
      i++
      const sub = readCount()
      tokens.push(sub === undefined ? { text: ch } : { text: ch, sub })
    } else if (ch === '·' || ch === '.') {
      i++
      let coeff = ''
      while (i < formula.length && /[0-9]/.test(formula[i])) coeff += formula[i++]
      tokens.push({ text: ch + coeff })
    } else {
      let run = ''
      while (i < formula.length && !TOKEN_START.test(formula[i])) run += formula[i++]
      tokens.push({ text: run })
    }
  }

  return sawElement ? tokens : []
}