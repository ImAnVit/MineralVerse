import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ATOM_INSTANCE_BUDGET } from '../../lib/renderBudget'

describe('Atoms instance limit', () => {
  const source = readFileSync(join(__dirname, 'Atoms.tsx'), 'utf8')

  it('uses the shared display budget instead of a literal limit', () => {
    expect(ATOM_INSTANCE_BUDGET).toBe(2400)
    expect(source).toContain('<Instances limit={ATOM_INSTANCE_BUDGET}')
    expect(source).not.toMatch(/<Instances[^>]*limit=\{\s*\d/)
  })
})
