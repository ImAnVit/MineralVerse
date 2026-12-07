import { useMemo, useRef, useState } from 'react'
import { useStore } from '../../state/store'
import { BUNDLED_QUARTZ_CIF, recordFromCif } from '../../data/library'
import { parseLibraryBackup, planRestore, type RestoreEntry, type RestorePlan } from '../../data/libraryBackup'
import { downloadText, exportCif, exportLibraryBackup, exportRecordJson } from '../../lib/export'
import { fmtFixed } from '../../lib/format'
import { analyseSilicateStructure } from '../../lib/silicate'
import schemaRaw from '../../data/mineral.schema.json?raw'
import { Formula } from '../ui/primitives'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

type SortKey = 'name' | 'system' | 'atoms' | 'recent'

interface ImportReport {
  status: 'ok' | 'error'
  fileName: string
  recordName?: string
  errors: string[]
  warnings: string[]
  info: string[]
}

function meanOrDash(value: number | null): string {
  return value === null ? '—' : fmtFixed(value, 4)
}

function Pipeline() {
  const steps = ['CIF file', 'Tokenizer', 'Symmetry expansion', 'Validation', 'MineralRecord', '3D + tabs']
  const W = 920
  const boxW = 128
  const gap = (W - steps.length * boxW) / (steps.length - 1)
  return (
    <svg className="pipeline" viewBox={`0 0 ${W} 74`} role="img" aria-label="Import pipeline: CIF file, tokenizer, symmetry expansion, validation, MineralRecord, 3D viewer and tabs">
      <defs>
        <marker id="pipe-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8Z" fill="#7dd3fc" />
        </marker>
      </defs>
      {steps.map((s, i) => {
        const x = i * (boxW + gap)
        return (
          <g key={s}>
            {i > 0 && (
              <line x1={x - gap + 2} x2={x - 4} y1={37} y2={37} stroke="#7dd3fc" strokeWidth="1.4" markerEnd="url(#pipe-arrow)" opacity="0.7" />
            )}
            <rect x={x} y={16} width={boxW} height={42} rx="10" className={`pipe-box${i === 4 ? ' highlight' : ''}`} />
            <text x={x + boxW / 2} y={41} textAnchor="middle" className="pipe-label">{s}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function ImportPage() {
  const minerals = useStore((s) => s.minerals)
  const addMineral = useStore((s) => s.addMineral)
  const addMinerals = useStore((s) => s.addMinerals)
  const removeMineral = useStore((s) => s.removeMineral)
  const setActiveMineral = useStore((s) => s.setActiveMineral)
  const pushToast = useStore((s) => s.pushToast)

  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [report, setReport] = useState<ImportReport | null>(null)
  const backupInputRef = useRef<HTMLInputElement>(null)
  const [restoreReport, setRestoreReport] = useState<{
    status: 'ok' | 'error'
    fileName: string
    summary: string
    errors: string[]
    details: RestoreEntry[]
  } | null>(null)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('name')
  const [analysisId, setAnalysisId] = useState('')

  const importText = async (text: string, fileName: string) => {
    const result = await recordFromCif(text, fileName)
    if (result.record) {
      addMineral(result.record)
      pushToast(`Imported ${result.record.name} · ${result.record.structure.atoms.length} atoms/cell`, 'success')
      setReport({
        status: 'ok',
        fileName,
        recordName: result.record.name,
        errors: [],
        warnings: result.warnings,
        info: result.info,
      })
    } else {
      setReport({ status: 'error', fileName, errors: result.errors, warnings: result.warnings, info: result.info })
      pushToast(`Import failed: ${result.errors[0] ?? 'invalid CIF'}`, 'danger')
    }
  }

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!/\.(cif|txt)$/i.test(file.name)) {
      setReport({ status: 'error', fileName: file.name, errors: ['Unsupported file type — provide a .cif file (plain text).'], warnings: [], info: [] })
      return
    }
    void file.text().then((text) => importText(text, file.name))
  }

  const restoreBackup = async (text: string, fileName: string) => {
    const parsed = parseLibraryBackup(text)
    if (!parsed.backup) {
      setRestoreReport({ status: 'error', fileName, summary: 'Backup rejected', errors: parsed.errors, details: [] })
      pushToast('Backup rejected — nothing was changed', 'danger')
      return
    }
    let plan: RestorePlan
    try {
      plan = await planRestore(parsed.backup, minerals)
    } catch (error) {
      setRestoreReport({
        status: 'error',
        fileName,
        summary: 'Backup rejected',
        errors: [`Restore could not be completed: ${(error as Error).message}. No records were changed.`],
        details: [],
      })
      pushToast('Restore failed — nothing was changed', 'danger')
      return
    }
    const counts = { restored: 0, existing: 0, rejected: 0, conflict: 0 }
    for (const e of plan.entries) counts[e.outcome]++
    if (plan.accepted.length > 0) addMinerals(plan.accepted)
    setRestoreReport({
      status: counts.rejected > 0 || counts.conflict > 0 ? 'error' : 'ok',
      fileName,
      summary: `Restored ${counts.restored} · already present ${counts.existing} · rejected ${counts.rejected} · conflicts ${counts.conflict}`,
      errors: [],
      details: plan.entries.filter((e) => e.outcome === 'rejected' || e.outcome === 'conflict'),
    })
    pushToast(
      counts.restored > 0 ? `Restored ${counts.restored} record${counts.restored === 1 ? '' : 's'} from backup` : 'No new records to restore',
      counts.rejected > 0 || counts.conflict > 0 ? 'warning' : 'success',
    )
  }

  const handleBackupFile = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!/\.json$/i.test(file.name)) {
      setRestoreReport({
        status: 'error',
        fileName: file.name,
        summary: 'Backup rejected',
        errors: ['Unsupported file type — provide a .json library backup.'],
        details: [],
      })
      return
    }
    void file.text().then((text) => restoreBackup(text, file.name))
  }

  const library = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = minerals.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.formula.toLowerCase().includes(q) ||
        m.structure.spaceGroupName.toLowerCase().includes(q) ||
        m.structure.crystalSystem.includes(q),
    )
    const sorted = [...filtered]
    switch (sort) {
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name))
        break
      case 'system':
        sorted.sort((a, b) => a.structure.crystalSystem.localeCompare(b.structure.crystalSystem) || a.name.localeCompare(b.name))
        break
      case 'atoms':
        sorted.sort((a, b) => b.structure.atoms.length - a.structure.atoms.length)
        break
      case 'recent':
        sorted.sort((a, b) => Number(a.bundled) - Number(b.bundled))
        break
    }
    return sorted
  }, [minerals, query, sort])

  const importedRecords = useMemo(() => minerals.filter((m) => !m.bundled), [minerals])
  const analysisRecord =
    importedRecords.find((m) => m.id === analysisId) ??
    importedRecords[importedRecords.length - 1] ??
    null
  const analysis = useMemo(
    () => (analysisRecord ? analyseSilicateStructure(analysisRecord.structure) : null),
    [analysisRecord],
  )

  const deleteRecord = (id: string) => {
    const rec = removeMineral(id)
    if (rec) {
      pushToast(`Removed ${rec.name} from library`, 'warning', () => addMineral(rec))
    }
  }

  return (
    <div className="page import-page">
      <Reveal>
        <header className="page-head">
          <h1>Import &amp; library</h1>
          <p className="dim">
            Drop a validated CIF file to add a mineral. Imports run through the exact same parser
            as the bundled α-quartz reference — symmetry expansion, deduplication and validation
            included. Records persist in this browser.
          </p>
        </header>
      </Reveal>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>CIF import pipeline</h3>
          <span className="chip mono">schema 1.0.0</span>
        </header>
        <Pipeline />
        <div
          className={`dropzone${dragging ? ' dragging' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Upload a CIF file"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files) }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 16V4m0 0 4 4m-4-4L8 8M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
          </svg>
          <strong>Drop a .cif file here, or click to browse</strong>
          <span className="dim small">
            Requires _cell_length_*, _cell_angle_*, symmetry operations and an atom site loop.
            Quoted strings, semicolon text blocks and standard uncertainties are handled.
          </span>
          <input
            ref={inputRef}
            type="file"
            accept=".cif,.txt"
            hidden
            onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }}
          />
        </div>
        <div className="import-actions">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => { void importText(BUNDLED_QUARTZ_CIF, 'quartz-9000775-demo.cif') }}
          >
            Try the pipeline with the bundled quartz CIF
          </button>
        </div>

        {report && (
          <div className={`import-report ${report.status}`} role="status">
            <strong>
              {report.status === 'ok'
                ? `✓ ${report.fileName} imported as “${report.recordName}”`
                : `✕ ${report.fileName} rejected`}
            </strong>
            {report.errors.map((e, i) => <p key={`e${i}`} className="val-error">✕ {e}</p>)}
            {report.warnings.map((w, i) => <p key={`w${i}`} className="val-warn">⚠ {w}</p>)}
            {report.info.map((n, i) => <p key={`i${i}`} className="dim small">ℹ {n}</p>)}
            {report.status === 'ok' && (
              <p className="dim small">
                The record is now in the library below and available in the Explorer and Compare pages.
              </p>
            )}
          </div>
        )}
      </Reveal>

      <Reveal className="card" delay={80}>
        <header className="card-head">
          <h3>Imported silicate analysis</h3>
          <span className="chip mono">imported · calculated</span>
        </header>
        <p className="dim small">
          Applies the same fixed geometric Si–O engine as the registered four-mineral investigation
          to a record you imported. It is separate from that investigation, is never added to its
          sample, and computes no hypothesis verdict.
        </p>

        {importedRecords.length === 0 ? (
          <p className="dim small">
            No imported records yet. Import a CIF above to analyse its Si–O geometry.
          </p>
        ) : (
          <>
            <div className="library-tools">
              <select
                aria-label="Imported record to analyse"
                value={analysisRecord?.id ?? ''}
                onChange={(e) => setAnalysisId(e.target.value)}
              >
                {importedRecords.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} · {m.formula}</option>
                ))}
              </select>
            </div>

            {analysisRecord && analysis && (
              <>
                <article className="inv-sample">
                  <header>
                    <Formula formula={analysisRecord.formula} className="slot-formula" />
                    <strong>{analysisRecord.name}</strong>
                  </header>
                  <dl className="slot-stats mono">
                    <div>
                      <dt>source file</dt>
                      <dd>{analysisRecord.structure.provenance.fileName ?? 'not recorded'}</dd>
                    </div>
                    <div>
                      <dt>space group</dt>
                      <dd>
                        {analysisRecord.structure.spaceGroupName}
                        {analysisRecord.structure.spaceGroupNumber
                          ? ` (#${analysisRecord.structure.spaceGroupNumber})`
                          : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>conditions</dt>
                      <dd>{analysisRecord.structure.conditions ?? 'not stated'}</dd>
                    </div>
                  </dl>
                  <div className="inv-sample-foot">
                    <ProvenanceBadge provenance={analysisRecord.structure.provenance} compact />
                    <ProvenanceBadge
                      provenance={{ kind: 'calculated', source: 'This app · imported coordinates' }}
                      compact
                    />
                    <button
                      type="button"
                      className="btn ghost small"
                      onClick={() => setActiveMineral(analysisRecord.id)}
                    >
                      Open in Explorer →
                    </button>
                  </div>
                </article>

                <p
                  className={
                    analysis.status === 'analysable'
                      ? 'dim small'
                      : analysis.status === 'partial'
                        ? 'callout warn'
                        : 'inv-warning'
                  }
                >
                  {analysis.summary}
                </p>

                {analysis.issues.length > 0 && (
                  <>
                    <h4 className="inv-subhead">Core Si sites without a tetrahedron</h4>
                    <div className="table-scroll">
                      <table className="data-table inv-table">
                        <thead>
                          <tr>
                            <th>Si site</th>
                            <th>O ligands</th>
                            <th>Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysis.issues.map((issue) => (
                            <tr key={issue.siteIndex}>
                              <td className="mono">{issue.label}</td>
                              <td className="mono">{issue.coordination}</td>
                              <td>{issue.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="dim small inv-note">
                      Every core Si site is reported. A site is only treated as a tetrahedron when
                      it has exactly four O ligands under the fixed criterion.
                    </p>
                  </>
                )}

                {analysis.tetrahedra.length > 0 && (
                  <>
                    <h4 className="inv-subhead">Si–O tetrahedra</h4>
                    <div className="table-scroll">
                      <table className="data-table inv-table">
                        <thead>
                          <tr>
                            <th>Si site × mult.</th>
                            <th>CN</th>
                            <th>Si-bridging O</th>
                            <th>Non-bridging O</th>
                            <th>Bridging mean (Å)</th>
                            <th>Non-bridging mean (Å)</th>
                            <th>Overall range (Å)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysis.tetrahedra.map((tetrahedron) => (
                            <tr key={tetrahedron.siteIndex}>
                              <td className="mono">{tetrahedron.label} ×{tetrahedron.multiplicity}</td>
                              <td className="mono">{tetrahedron.coordination}</td>
                              <td className="mono">{tetrahedron.bridgingCount}</td>
                              <td className="mono">{tetrahedron.nonBridgingCount}</td>
                              <td className="mono">{meanOrDash(tetrahedron.bridgingMean)}</td>
                              <td className="mono">{meanOrDash(tetrahedron.nonBridgingMean)}</td>
                              <td className="mono">
                                {fmtFixed(tetrahedron.min, 4)}–{fmtFixed(tetrahedron.max, 4)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <h4 className="inv-subhead">Individual Si–O bonds</h4>
                    <div className="table-scroll">
                      <table className="data-table inv-table">
                        <thead>
                          <tr>
                            <th>Si site</th>
                            <th>O site</th>
                            <th>Si–O (Å)</th>
                            <th>Classification</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysis.tetrahedra.flatMap((tetrahedron) =>
                            tetrahedron.bonds.map((bond, i) => (
                              <tr key={`${tetrahedron.siteIndex}-${i}`}>
                                <td className="mono">{tetrahedron.label}</td>
                                <td className="mono">{bond.ligandLabel}</td>
                                <td className="mono">{fmtFixed(bond.length, 4)}</td>
                                <td>
                                  <span className={`inv-tag ${bond.siBridging ? 'bridging' : 'nonbridging'}`}>
                                    {bond.siBridging ? 'Si-bridging' : 'non-bridging'}
                                  </span>
                                </td>
                              </tr>
                            )),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                <p className="dim small inv-note">
                  Calculated from the imported CIF&apos;s deposited coordinates. Published geometry
                  is not an input. This is a geometric analysis, not a bond-order or bond-valence
                  analysis. The registered four-mineral investigation and its verdict are unchanged.
                </p>
              </>
            )}
          </>
        )}
      </Reveal>

      <Reveal className="card" delay={100}>
        <header className="card-head">
          <h3>Library · {minerals.length} record{minerals.length === 1 ? '' : 's'}</h3>
          <div className="library-tools">
            <input
              type="search"
              placeholder="Search name, formula, space group…"
              aria-label="Search library"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select aria-label="Sort library" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="name">Sort: name</option>
              <option value="system">Sort: crystal system</option>
              <option value="atoms">Sort: atoms per cell</option>
              <option value="recent">Sort: bundled first</option>
            </select>
          </div>
        </header>
        <div className="library-list">
          {library.length === 0 && <p className="dim small">No records match “{query}”.</p>}
          {library.map((m) => (
            <div key={m.id} className="library-row">
              <div className="library-main">
                <strong>{m.name}</strong>
                <Formula formula={m.formula} />
                <span className="chip">{m.structure.crystalSystem}</span>
                <span className="chip mono">{m.structure.spaceGroupName}</span>
                <span className="dim small mono">{m.structure.atoms.length} atoms · V {fmtFixed(m.structure.volume, 1)} Å³</span>
              </div>
              <div className="library-side">
                <ProvenanceBadge provenance={m.structure.provenance} compact />
                <div className="library-actions">
                  <button type="button" className="btn ghost small" onClick={() => setActiveMineral(m.id)}>Open</button>
                  <button type="button" className="btn ghost small" onClick={() => { exportRecordJson(m); pushToast('MineralRecord JSON exported', 'success') }}>JSON</button>
                  <button type="button" className="btn ghost small" onClick={() => { exportCif(m); pushToast('Source CIF exported', 'success') }}>CIF</button>
                  <button
                    type="button"
                    className="btn ghost small danger"
                    disabled={m.bundled}
                    title={m.bundled ? 'Bundled reference records cannot be deleted' : 'Delete record'}
                    onClick={() => deleteRecord(m.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal className="card" delay={140}>
        <header className="card-head">
          <h3>Data schema &amp; interchange</h3>
        </header>
        <p className="body-text">
          Every record conforms to <code className="mono">MineralRecord v1.0.0</code> — a standardized
          JSON schema separating scientific data from visualization. The same schema is produced by
          the CIF importer and consumed by the viewer, tabs and comparison table, so future minerals
          and validated CIF imports need no UI changes.
        </p>
        <div className="export-row">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => { downloadText('mineral.schema.json', schemaRaw, 'application/json'); pushToast('JSON Schema downloaded', 'success') }}
          >
            Download JSON Schema
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => { exportRecordJson(minerals[0]); pushToast('Sample MineralRecord exported', 'success') }}
          >
            Download sample record (α-quartz)
          </button>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              const n = exportLibraryBackup(minerals)
              pushToast(`Exported ${n} imported record${n === 1 ? '' : 's'} (bundled α-quartz ships with the app)`, 'success')
            }}
          >
            Export library backup
          </button>
          <button type="button" className="btn ghost small" onClick={() => backupInputRef.current?.click()}>
            Restore from backup
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => { handleBackupFile(e.target.files); e.target.value = '' }}
          />
        </div>

        {restoreReport && (
          <div className={`import-report ${restoreReport.status}`} role="status">
            <strong>
              {restoreReport.status === 'ok' ? '✓' : '✕'} {restoreReport.fileName} — {restoreReport.summary}
            </strong>
            {restoreReport.errors.map((e, i) => <p key={`be${i}`} className="val-error">✕ {e}</p>)}
            {restoreReport.details.map((d, i) => (
              <p key={`bd${i}`} className={d.outcome === 'conflict' ? 'val-warn' : 'val-error'}>
                {d.outcome === 'conflict' ? '⚠' : '✕'} {d.id ?? `record #${d.index + 1}`} — {d.reason}
              </p>
            ))}
            <p className="dim small">
              Existing records are never overwritten. The library is only changed once the whole backup has been checked.
            </p>
          </div>
        )}
      </Reveal>
    </div>
  )
}