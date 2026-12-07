import type { MineralRecord } from '../types/mineral'
import { buildLibraryBackup } from '../data/libraryBackup'

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function exportRecordJson(record: MineralRecord): void {
  downloadText(
    `mineralverse-${record.id}.json`,
    JSON.stringify(record, null, 2),
    'application/json',
  )
}

export function exportCif(record: MineralRecord): void {
  downloadText(
    `mineralverse-${record.id}.cif`,
    record.structure.rawCif,
    'chemical/x-cif',
  )
}

export function exportLibraryBackup(records: MineralRecord[]): number {
  const imported = records.filter((r) => !r.bundled)
  const backup = buildLibraryBackup(imported, new Date().toISOString())
  downloadText(
    `mineralverse-library-backup-${backup.exportedAt.slice(0, 10)}.json`,
    JSON.stringify(backup, null, 2),
    'application/json',
  )
  return imported.length
}

export const viewerRefs: {
  gl: import('three').WebGLRenderer | null
  container: HTMLDivElement | null
} = { gl: null, container: null }

export function exportScreenshot(name: string): boolean {
  const gl = viewerRefs.gl
  if (!gl) return false
  try {
    const url = gl.domElement.toDataURL('image/png')
    downloadDataUrl(`mineralverse-${name}.png`, url)
    return true
  } catch {
    return false
  }
}