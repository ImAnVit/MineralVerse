import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildQuartzRecord, recordFromCif } from '../data/library'
import { parseLibraryBackup } from '../data/libraryBackup'
import type { MineralRecord } from '../types/mineral'
import { exportLibraryBackup } from './export'

const FIXTURE_DIR = join(__dirname, '__fixtures__', 'cif')
const CLOCK = '2026-11-14T12:00:00.000Z'

async function fixture(name: string): Promise<MineralRecord> {
  const { record } = await recordFromCif(readFileSync(join(FIXTURE_DIR, name), 'utf8'), name)
  if (!record) throw new Error(`fixture ${name} failed to parse`)
  return record
}

describe('exportLibraryBackup', () => {
  let captured: Blob[] = []
  let downloads: string[] = []

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(CLOCK))
    captured = []
    downloads = []
    const anchor = {
      href: '',
      download: '',
      click: () => { downloads.push(anchor.download) },
      remove: () => {},
    }
    vi.stubGlobal('document', { createElement: () => anchor, body: { appendChild: () => {} } })
    vi.stubGlobal('window', { setTimeout: () => 0 })
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      captured.push(blob as Blob)
      return 'blob:captured'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('exports only the imported records and reports their count', async () => {
    const halite = await fixture('halite-9000629.cif')
    const rutile = await fixture('rutile-9004141.cif')
    const quartz = buildQuartzRecord()

    const count = exportLibraryBackup([quartz, halite, rutile])

    expect(count).toBe(2)
    expect(captured).toHaveLength(1)
    const parsed = parseLibraryBackup(await captured[0].text())
    expect(parsed.errors).toStrictEqual([])
    expect(parsed.backup?.recordCount).toBe(2)
    expect(parsed.backup?.records.map((r) => r.id)).toStrictEqual([halite.id, rutile.id])
    expect(parsed.backup?.records.some((r) => r.bundled)).toBe(false)
    expect(parsed.backup?.records[0].structure.rawCif).toBe(halite.structure.rawCif)
  })

  it('names the download after the export date', async () => {
    const halite = await fixture('halite-9000629.cif')
    exportLibraryBackup([halite])
    expect(downloads).toStrictEqual(['mineralverse-library-backup-2026-11-14.json'])
  })
})