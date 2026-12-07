import { describe, expect, it } from 'vitest'
import synthesis from './scientific-synthesis.json'
import { renderScientificSynthesis } from './renderScientificSynthesis.mjs'

describe('renderScientificSynthesis', () => {
  it('renders every registered investigation and preserves the evidence boundary', () => {
    const report = renderScientificSynthesis(synthesis)
    expect(report).toContain('# MineralVerse P1.40 — Scientific Investigation Synthesis')
    for (const investigation of synthesis.investigations) {
      expect(report).toContain(investigation.id)
      expect(report).toContain(investigation.title)
      expect(report).toContain(investigation.verificationStatus)
      expect(report).toContain(investigation.scientificOutcome)
      expect(report).toContain(investigation.findingClass)
    }
    expect(report).toContain('Verification status is not scientific validation')
    expect(report).toContain('No replication was completed')
  })

  it('is deterministic and contains no current-time timestamp', () => {
    const first = renderScientificSynthesis(synthesis)
    const second = renderScientificSynthesis(synthesis)
    expect(first).toBe(second)
    expect(first).not.toMatch(/Generated:|generatedAt|new Date/)
    expect(first.endsWith('\n')).toBe(true)
  })
})
