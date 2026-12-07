import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PROJECTION_PATH,
  getProjectionPath,
  resetProjectionPath,
  selectRecord,
  setProjectionPath,
} from './projectionFlag'

afterEach(() => resetProjectionPath())

describe('the projection feature flag', () => {
  it('defaults to the legacy path', () => {
    expect(DEFAULT_PROJECTION_PATH).toBe('legacy')
    expect(getProjectionPath()).toBe('legacy')
  })

  it('runs the legacy builder by default', async () => {
    const result = await selectRecord({ legacy: () => 'old', database: () => 'new' })
    expect(result).toBe('old')
  })

  it('runs the database projector only when explicitly selected', async () => {
    setProjectionPath('database')
    const result = await selectRecord({ legacy: () => 'old', database: () => 'new' })
    expect(result).toBe('new')
  })

  it('keeps the legacy path callable after switching, so rollback is a flag flip', async () => {
    setProjectionPath('database')
    expect(await selectRecord({ legacy: () => 'old', database: () => 'new' })).toBe('new')
    setProjectionPath('legacy')
    expect(await selectRecord({ legacy: () => 'old', database: () => 'new' })).toBe('old')
  })

  it('rejects an unknown path instead of silently falling back', () => {
    expect(() => setProjectionPath('sqlite' as never)).toThrow(/Unknown projection path/)
    expect(getProjectionPath()).toBe('legacy')
  })

  it('resets to the default', () => {
    setProjectionPath('database')
    resetProjectionPath()
    expect(getProjectionPath()).toBe('legacy')
  })

  it('propagates a projector failure rather than substituting the legacy record', async () => {
    setProjectionPath('database')
    await expect(
      selectRecord({
        legacy: () => 'old',
        database: () => {
          throw new Error('artifact missing')
        },
      }),
    ).rejects.toThrow('artifact missing')
  })

  it('awaits an async projector', async () => {
    setProjectionPath('database')
    const result = await selectRecord({
      legacy: () => 'old',
      database: async () => {
        await Promise.resolve()
        return 'new'
      },
    })
    expect(result).toBe('new')
  })
})