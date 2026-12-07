import { useEffect, useState } from 'react'
import type { MineralRecord } from '../../types/mineral'
import type { SupercellResult } from '../../lib/crystal'
import { elementColor } from '../../lib/chemistry'
import { fmtFixed } from '../../lib/format'
import { exportScreenshot, viewerRefs } from '../../lib/export'
import { formatSupercell, supercellReductionNotice, type SupercellBudget } from '../../lib/renderBudget'
import { useStore } from '../../state/store'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'

const Icon = ({ d, size = 15 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
)

const ICONS = {
  zoomIn: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-5.2-5.2M11 8v6M8 11h6',
  zoomOut: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-5.2-5.2M8 11h6',
  reset: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5',
  rotate: 'M12 3a9 9 0 1 1-9 9M3 12h4m-4 0 2.5-2.5M12 7v5l3 2',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4V8Zm8 8.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  collapse: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  close: 'M6 6l12 12M18 6 6 18',
}

export function Hud({
  mineral,
  data,
  neighborCount,
  budget,
}: {
  mineral: MineralRecord
  data: SupercellResult
  neighborCount: number
  budget: SupercellBudget
}) {
  const settings = useStore((s) => s.display)
  const setDisplay = useStore((s) => s.setDisplay)
  const sendViewCmd = useStore((s) => s.sendViewCmd)
  const selectedKey = useStore((s) => s.selectedAtom)
  const select = useStore((s) => s.select)
  const pushToast = useStore((s) => s.pushToast)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const h = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  const selectedAtom = selectedKey !== null ? data.atoms.find((a) => a.key === selectedKey) ?? null : null
  const shownSupercell = budget.effective ?? budget.requested
  const reduction = supercellReductionNotice(budget.requested, budget.effective)
  const s = mineral.structure
  const elementCounts = new Map<string, number>()
  for (const a of s.atoms) elementCounts.set(a.element, (elementCounts.get(a.element) ?? 0) + 1)

  const toggleFullscreen = () => {
    const el = viewerRefs.container
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }

  const screenshot = () => {
    if (exportScreenshot(mineral.id)) pushToast('Screenshot saved as PNG', 'success')
    else pushToast('Screenshot unavailable — renderer not ready', 'warning')
  }

  const btn = (label: string, icon: keyof typeof ICONS, onClick: () => void, active = false) => (
    <button
      type="button"
      className={`hud-btn${active ? ' active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
    >
      <Icon d={ICONS[icon]} />
    </button>
  )

  return (
    <div className="hud">
      <div className="hud-top-left">
        <div className="hud-title">
          <span className="hud-name">{mineral.name}</span>
          <span className="hud-formula">{mineral.formula}</span>
        </div>
        <div className="hud-chips">
          <span className="chip">{s.crystalSystem}</span>
          <span className="chip mono">{s.spaceGroupName}{s.spaceGroupNumber ? ` · #${s.spaceGroupNumber}` : ''}</span>
          <ProvenanceBadge provenance={s.provenance} compact />
        </div>
      </div>

      <div className="hud-toolbar" role="toolbar" aria-label="Viewer controls">
        {btn('Zoom in', 'zoomIn', () => sendViewCmd('zoom-in'))}
        {btn('Zoom out', 'zoomOut', () => sendViewCmd('zoom-out'))}
        {btn('Reset view (R)', 'reset', () => sendViewCmd('reset'))}
        {btn('Auto-rotate (Space)', 'rotate', () => setDisplay({ autoRotate: !settings.autoRotate }), settings.autoRotate)}
        {btn('Save PNG screenshot', 'camera', screenshot)}
        {btn(isFullscreen ? 'Exit fullscreen' : 'Fullscreen', isFullscreen ? 'collapse' : 'expand', toggleFullscreen)}
      </div>

      <div className="hud-bottom-left">
        {selectedAtom ? (
          <div className="selection-chip" role="status">
            <span className="element-dot" style={{ background: elementColor(selectedAtom.element, settings.palette) }} />
            <div className="selection-body">
              <strong>
                {selectedAtom.element} · site {selectedAtom.label}
                {selectedAtom.boundary && <em className="tag-image"> periodic image</em>}
              </strong>
              <span className="mono dim">
                x {fmtFixed(((selectedAtom.fract[0] % 1) + 1) % 1, 4)} · y {fmtFixed(((selectedAtom.fract[1] % 1) + 1) % 1, 4)} · z {fmtFixed(((selectedAtom.fract[2] % 1) + 1) % 1, 4)}
              </span>
              <span className="dim">
                cell [{selectedAtom.cellOffset.join(', ')}] · {neighborCount} bond{neighborCount === 1 ? '' : 's'} shown
              </span>
            </div>
            <button type="button" className="hud-btn small" aria-label="Clear selection" onClick={() => select(null)}>
              <Icon d={ICONS.close} size={12} />
            </button>
          </div>
        ) : (
          <div className="hud-hint">
            Drag to orbit · scroll to zoom · click an atom for details
            <span className="kbd-hints"><kbd>R</kbd> reset · <kbd>Space</kbd> rotate</span>
          </div>
        )}
      </div>

      <div className="hud-bottom-right">
        <div className="legend">
          {[...elementCounts.entries()].map(([el, n]) => (
            <span key={el} className="legend-item">
              <span className="element-dot" style={{ background: elementColor(el, settings.palette) }} />
              {el} <span className="dim">×{n}/cell</span>
            </span>
          ))}
          <span className="legend-item dim">
            {data.atoms.length} atoms shown · {formatSupercell(shownSupercell)}
          </span>
          {reduction && (
            <span className="legend-item legend-note" role="status">
              {reduction}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}