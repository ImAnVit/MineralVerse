import type { Quantity, QuantityKind } from '../types/mineral'

const STATISTIC_SCALES: QuantityKind[] = ['ratio', 'interval']

function statisticValues(qs: Quantity[], minCount: number): number[] {
  if (qs.length < minCount) throw new Error(`at least ${minCount} quantities are required`)
  const values: number[] = []
  for (const q of qs) {
    if (!STATISTIC_SCALES.includes(q.kind)) {
      throw new Error(`${q.kind} scale does not support mean or standard deviation`)
    }
    if (q.status !== 'present' || q.value === null || !Number.isFinite(q.value)) {
      throw new Error(`quantity with status '${q.status}' has no usable value`)
    }
    values.push(q.value)
  }
  if (new Set(qs.map((q) => q.kind)).size > 1) {
    throw new Error('mixed measurement scales cannot be combined')
  }
  if (new Set(qs.map((q) => q.unit)).size > 1) {
    throw new Error('mixed units cannot be combined')
  }
  return values
}

// su is deliberately not propagated: combining esd, sd, se and expanded
// uncertainties requires assumptions the source does not state.
function derived(template: Quantity, value: number): Quantity {
  return {
    status: 'present',
    value,
    unit: template.unit,
    su: null,
    suKind: null,
    kind: template.kind,
    literal: null,
  }
}

export function meanQuantity(qs: Quantity[]): Quantity {
  const values = statisticValues(qs, 1)
  return derived(qs[0], values.reduce((a, b) => a + b, 0) / values.length)
}

export function stdDevQuantity(qs: Quantity[]): Quantity {
  const values = statisticValues(qs, 2)
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const sumSq = values.reduce((s, v) => s + (v - mean) ** 2, 0)
  return derived(qs[0], Math.sqrt(sumSq / (values.length - 1)))
}