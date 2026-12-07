import { useMemo } from 'react'
import { useActiveMineral } from '../../state/store'
import { CU_K_ALPHA, powderReflections } from '../../lib/crystal'
import { fmtFixed } from '../../lib/format'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'
import { RamanChart } from './RamanChart'

const CALC = { kind: 'calculated' as const, source: 'This app · from imported cell' }

function XrdPattern({ reflections }: { reflections: ReturnType<typeof powderReflections> }) {
  const W = 920
  const H = 170
  const ML = 46
  const MR = 16
  const base = 128
  const visible = reflections.filter((r) => r.twoTheta !== null)
  const lo = Math.max(5, Math.floor(Math.min(...visible.map((r) => r.twoTheta!)) - 3))
  const hi = Math.ceil(Math.max(...visible.map((r) => r.twoTheta!)) + 3)
  const sx = (t: number) => ML + ((t - lo) / (hi - lo)) * (W - ML - MR)
  const ticks: number[] = []
  for (let t = Math.ceil(lo / 10) * 10; t <= hi; t += 10) ticks.push(t)

  return (
    <svg
      className="xrd-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Calculated powder XRD peak positions, ${visible.length} reflections between ${lo} and ${hi} degrees two-theta, copper K-alpha radiation. Positions only; intensities are not calculated.`}
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={sx(t)} x2={sx(t)} y1={26} y2={base} className="chart-grid faint" />
          <text x={sx(t)} y={base + 18} textAnchor="middle" className="chart-tick">{t}</text>
        </g>
      ))}
      <line x1={ML} x2={W - MR} y1={base} y2={base} className="chart-axis" />
      <text x={ML + (W - ML - MR) / 2} y={H - 6} textAnchor="middle" className="chart-axis-label">
        2θ (°) · Cu Kα, λ = {CU_K_ALPHA} Å
      </text>
      {visible.map((r, i) => {
        const x = sx(r.twoTheta!)
        const tall = i % 2 === 0
        const top = tall ? 40 : 58
        return (
          <g key={`${r.h}${r.k}${r.l}`}>
            <line x1={x} x2={x} y1={base} y2={top} className="xrd-stick" />
            <text x={x} y={top - 6} textAnchor="middle" className="peak-label">
              {r.h}{r.k}{r.l}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function SpectroscopyTab() {
  const mineral = useActiveMineral()
  const raman = mineral.raman

  const reflections = useMemo(
    () => powderReflections(mineral.structure.lattice, 3, 16),
    [mineral.structure.lattice],
  )

  return (
    <div className="tab-grid">
      {raman ? (
        <Reveal className="card wide">
          <header className="card-head">
            <h3>Raman spectrum · {mineral.name}</h3>
            <div className="badge-row">
              <ProvenanceBadge provenance={raman.positionsProvenance} compact />
              <ProvenanceBadge provenance={raman.symmetryProvenance} compact />
              <ProvenanceBadge provenance={raman.shapeProvenance} compact />
            </div>
          </header>
          <RamanChart dataset={raman} accent={mineral.accent} />
          <p className="callout warn">
            <strong>Read the provenance:</strong> band <em>positions</em> are experimental
            ({raman.positionsProvenance.source}); <em>symmetry labels</em> come from a published
            PBE0 calculation ({raman.symmetryProvenance.source}); the <em>curve, relative
            intensities and widths are illustrative only</em> and are not measured values.
            {raman.excitationNm ? ` Excitation: ${raman.excitationNm} nm.` : ''}
          </p>
          <p className="dim small">{raman.note}</p>
        </Reveal>
      ) : (
        <Reveal className="card wide">
          <div className="empty-state">
            <h3>No Raman dataset for this record</h3>
            <p>
              Curated vibrational spectra are bundled per mineral. Imported CIF files carry
              structural data only — the calculated powder XRD positions below are still available.
            </p>
          </div>
        </Reveal>
      )}

      {raman && (
        <Reveal className="card wide" delay={60}>
          <header className="card-head">
            <h3>Raman band list</h3>
            <span className="dim small">{raman.peaks.length} bands</span>
          </header>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Position (cm⁻¹)</th><th>Symmetry</th><th>Mode #</th>
                  <th>Strength</th><th>Rel. intensity*</th><th>FWHM* (cm⁻¹)</th>
                </tr>
              </thead>
              <tbody>
                {raman.peaks.map((p) => (
                  <tr key={p.position} className={p.weak ? 'row-weak' : ''}>
                    <td className="mono">{p.position}</td>
                    <td className="mono">{p.symmetry ?? '—'}</td>
                    <td className="mono">{p.mode ?? '—'}</td>
                    <td>{p.weak ? 'weak / barely resolved' : 'observed'}</td>
                    <td className="mono dim">{p.relIntensity.toFixed(3)}</td>
                    <td className="mono dim">{p.fwhm}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dim small">
            * Illustrative schematic values — not measurements. Mode numbers follow the Γ-point
            ordering of the cited calculation; parenthesized symmetries in the source are shown
            without parentheses here and flagged in the reference detail.
          </p>
        </Reveal>
      )}

      <Reveal className="card wide" delay={90}>
        <header className="card-head">
          <h3>Powder XRD · calculated positions</h3>
          <ProvenanceBadge provenance={CALC} compact />
        </header>
        <XrdPattern reflections={reflections} />
        <p className="dim small">
          d-spacings from the reciprocal metric tensor of the imported cell; 2θ via Bragg’s law
          with Cu Kα (λ = {CU_K_ALPHA} Å). Sticks mark <strong>positions only</strong> — intensities
          would require a structure-factor calculation and are deliberately not shown.
          Systematic absences from the space group are not applied.
        </p>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>h k l</th><th>d (Å)</th><th>2θ Cu Kα (°)</th></tr>
            </thead>
            <tbody>
              {reflections.map((r) => (
                <tr key={`${r.h}-${r.k}-${r.l}`}>
                  <td className="mono">({r.h} {r.k} {r.l})</td>
                  <td className="mono">{fmtFixed(r.d, 4)}</td>
                  <td className="mono">{r.twoTheta !== null ? fmtFixed(r.twoTheta, 2) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </div>
  )
}