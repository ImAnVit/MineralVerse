import { useId, useMemo, useState } from 'react'
import type { RamanDataset } from '../../types/mineral'

const W = 920
const H = 360
const ML = 58
const MR = 18
const MT = 40
const MB = 46
const PW = W - ML - MR
const PH = H - MT - MB
const ETA = 0.3
const SAMPLES = 1000

interface Hover {
  px: number
  cm: number
  intensity: number
  peakLabel: string | null
}

export function RamanChart({ dataset, accent }: { dataset: RamanDataset; accent: string }) {
  const gid = useId().replace(/[:]/g, '')
  const [hover, setHover] = useState<Hover | null>(null)

  const model = useMemo(() => {
    const positions = dataset.peaks.map((p) => p.position)
    const xMin = Math.min(80, Math.min(...positions) - 50)
    const xMax = Math.max(1300, Math.max(...positions) + 60)
    const yMax = Math.max(1.05, Math.max(...dataset.peaks.map((p) => p.relIntensity)) * 1.08)
    const sx = (cm: number) => ML + ((cm - xMin) / (xMax - xMin)) * PW
    const sy = (v: number) => MT + PH - (v / yMax) * PH

    const curve = (cm: number): number => {
      let sum = 0
      for (const p of dataset.peaks) {
        const hw = p.fwhm / 2
        const t = (cm - p.position) / hw
        const g = Math.exp(-Math.LN2 * t * t)
        const l = 1 / (1 + t * t)
        sum += p.relIntensity * ((1 - ETA) * g + ETA * l)
      }
      return sum
    }

    const pts: { cm: number; v: number }[] = []
    for (let i = 0; i <= SAMPLES; i++) {
      const cm = xMin + ((xMax - xMin) * i) / SAMPLES
      pts.push({ cm, v: curve(cm) })
    }
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.cm).toFixed(2)},${sy(p.v).toFixed(2)}`).join('')
    const area = `${line}L${sx(xMax).toFixed(2)},${sy(0).toFixed(2)}L${sx(xMin).toFixed(2)},${sy(0).toFixed(2)}Z`

    const sorted = [...dataset.peaks].sort((a, b) => a.position - b.position)
    const rowEnds = [-Infinity, -Infinity]
    const labels = sorted.map((p) => {
      const x = sx(p.position)
      const row = x - rowEnds[0] >= 42 ? 0 : 1
      rowEnds[row] = x
      return { peak: p, x, y: sy(p.relIntensity), row }
    })

    const xTicks: number[] = []
    for (let t = Math.ceil(xMin / 100) * 100; t <= xMax; t += 100) xTicks.push(t)
    const yTicks = [0, 0.25, 0.5, 0.75, 1].filter((t) => t <= yMax)

    return { xMin, xMax, yMax, sx, sy, curve, line, area, labels, xTicks, yTicks }
  }, [dataset])

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    if (px < ML || px > W - MR) {
      setHover(null)
      return
    }
    const cm = model.xMin + ((px - ML) / PW) * (model.xMax - model.xMin)
    const intensity = model.curve(cm)
    let nearest: (typeof dataset.peaks)[number] | null = null
    let best = 14
    for (const p of dataset.peaks) {
      const d = Math.abs(p.position - cm)
      if (d < best) {
        best = d
        nearest = p
      }
    }
    setHover({
      px,
      cm,
      intensity,
      peakLabel: nearest
        ? `${nearest.position} cm⁻¹ · ${nearest.symmetry ?? '?'}${nearest.mode ? ` · mode ${nearest.mode}` : ''}${nearest.weak ? ' · weak' : ''}`
        : null,
    })
  }

  const tipW = 240
  const tipX = hover ? Math.min(Math.max(hover.px - tipW / 2, ML), W - MR - tipW) : 0
  const tipY = hover ? Math.max(MT + 6, model.sy(hover.intensity) - 74) : 0

  return (
    <svg
      className="raman-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Schematic Raman spectrum of ${dataset.peaks.length} bands from ${Math.round(model.xMin)} to ${Math.round(model.xMax)} wavenumbers. Band positions are experimental; curve shape is illustrative.`}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id={`area-${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.34" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id={`stroke-${gid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor={accent} />
          <stop offset="100%" stopColor="#f4b942" />
        </linearGradient>
      </defs>

      {model.yTicks.map((t) => (
        <g key={`y${t}`}>
          <line x1={ML} x2={W - MR} y1={model.sy(t)} y2={model.sy(t)} className="chart-grid" />
          <text x={ML - 8} y={model.sy(t) + 3.5} textAnchor="end" className="chart-tick">{t.toFixed(2)}</text>
        </g>
      ))}
      {model.xTicks.map((t) => (
        <g key={`x${t}`}>
          <line x1={model.sx(t)} x2={model.sx(t)} y1={MT} y2={MT + PH} className="chart-grid faint" />
          <text x={model.sx(t)} y={H - MB + 18} textAnchor="middle" className="chart-tick">{t}</text>
        </g>
      ))}
      <line x1={ML} x2={W - MR} y1={MT + PH} y2={MT + PH} className="chart-axis" />
      <line x1={ML} x2={ML} y1={MT} y2={MT + PH} className="chart-axis" />
      <text x={ML + PW / 2} y={H - 8} textAnchor="middle" className="chart-axis-label">Raman shift (cm⁻¹)</text>
      <text x={16} y={MT + PH / 2} textAnchor="middle" className="chart-axis-label" transform={`rotate(-90 16 ${MT + PH / 2})`}>
        Relative intensity (illustrative)
      </text>

      <path d={model.area} fill={`url(#area-${gid})`} />
      <path d={model.line} fill="none" stroke={`url(#stroke-${gid})`} strokeWidth="2" strokeLinejoin="round" />

      {model.labels.map(({ peak, x, y, row }) => (
        <g key={peak.position}>
          <line x1={x} x2={x} y1={y} y2={MT + PH} className="peak-drop" />
          <circle cx={x} cy={y} r={peak.weak ? 2.4 : 3.2} fill={peak.weak ? 'none' : accent} stroke={accent} strokeWidth="1.2" />
          <line x1={x} x2={x} y1={y - 5} y2={row === 0 ? 22 : 33} className="peak-leader" />
          <text x={x} y={row === 0 ? 16 : 30} textAnchor="middle" className={`peak-label${peak.weak ? ' weak' : ''}`}>
            {peak.position}
          </text>
        </g>
      ))}

      {hover && (
        <g className="chart-hover">
          <line x1={hover.px} x2={hover.px} y1={MT} y2={MT + PH} className="crosshair" />
          <circle cx={hover.px} cy={model.sy(hover.intensity)} r="4" fill={accent} stroke="#070b14" strokeWidth="1.5" />
          <g transform={`translate(${tipX} ${tipY})`}>
            <rect width={tipW} height="58" rx="8" className="chart-tip" />
            <text x="12" y="20" className="tip-title">
              {hover.peakLabel ?? `≈ ${Math.round(hover.cm)} cm⁻¹`}
            </text>
            <text x="12" y="38" className="tip-body">
              curve height {hover.intensity.toFixed(3)} · illustrative
            </text>
            <text x="12" y="51" className="tip-body dim">
              {hover.peakLabel ? 'position: experimental · shape: schematic' : 'between bands'}
            </text>
          </g>
        </g>
      )}
    </svg>
  )
}