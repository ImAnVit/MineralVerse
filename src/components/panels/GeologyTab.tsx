import { useActiveMineral } from '../../state/store'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'
import { Formula } from '../ui/primitives'

const SCHEMATIC = {
  kind: 'illustrative' as const,
  source: 'Schematic after Hemley et al. (1994)',
  referenceId: 'hemley1994',
  detail: 'Phase fields are simplified for teaching; boundary positions are approximate and the diagram is not to scale.',
}

function PTDiagram() {
  const W = 920
  const H = 430
  const ML = 58
  const MR = 20
  const MT = 22
  const MB = 50
  const sx = (t: number) => ML + (t / 1800) * (W - ML - MR)
  const sy = (p: number) => MT + (1 - p / 10) * (H - MT - MB)
  const poly = (pts: [number, number][]) => pts.map(([t, p]) => `${sx(t).toFixed(1)},${sy(p).toFixed(1)}`).join(' ')

  const regions: { name: string; pts: [number, number][]; fill: string; label: [number, number] }[] = [
    { name: 'α-quartz', pts: [[0, 0], [573, 0], [650, 3], [0, 2.5]], fill: 'rgba(125,211,252,0.14)', label: [270, 1.15] },
    { name: 'β-quartz', pts: [[573, 0], [870, 0], [1000, 1.2], [1400, 3.4], [650, 3]], fill: 'rgba(125,211,252,0.07)', label: [760, 1.7] },
    { name: 'Tridymite', pts: [[870, 0], [1470, 0], [1550, 0.8], [1400, 3.4], [1000, 1.2]], fill: 'rgba(244,185,66,0.10)', label: [1150, 0.8] },
    { name: 'Cristobalite', pts: [[1470, 0], [1713, 0], [1800, 3], [1800, 3.7], [1400, 3.4], [1550, 0.8]], fill: 'rgba(244,185,66,0.16)', label: [1600, 1.5] },
    { name: 'Coesite', pts: [[0, 2.5], [1800, 3.7], [1800, 9.6], [0, 7.8]], fill: 'rgba(192,132,252,0.12)', label: [760, 5.6] },
    { name: 'Stishovite', pts: [[0, 7.8], [1800, 9.6], [1800, 10], [0, 10]], fill: 'rgba(192,132,252,0.22)', label: [760, 9.0] },
  ]

  const boundaries: [number, number][][] = [
    [[573, 0], [650, 3]],
    [[0, 2.5], [1800, 3.7]],
    [[0, 7.8], [1800, 9.6]],
    [[870, 0], [1000, 1.2]],
    [[1470, 0], [1550, 0.8]],
    [[1713, 0], [1800, 3]],
  ]

  return (
    <svg
      className="pt-chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Schematic pressure-temperature stability diagram of SiO2 polymorphs: alpha and beta quartz at low pressure, tridymite and cristobalite at high temperature, coesite and stishovite at high pressure. Illustrative, after Hemley et al. 1994."
    >
      {regions.map((r) => (
        <g key={r.name}>
          <polygon points={poly(r.pts)} fill={r.fill} stroke="none" />
          <text x={sx(r.label[0])} y={sy(r.label[1])} textAnchor="middle" className="pt-region">{r.name}</text>
        </g>
      ))}
      {boundaries.map((b, i) => (
        <polyline key={i} points={poly(b)} fill="none" className="pt-boundary" />
      ))}
      <line x1={sx(573)} x2={sx(573)} y1={sy(0)} y2={sy(0.55)} className="pt-marker" />
      <text x={sx(573)} y={sy(0) + 30} textAnchor="middle" className="pt-marker-label">573 °C</text>

      {[0, 300, 600, 900, 1200, 1500, 1800].map((t) => (
        <text key={t} x={sx(t)} y={H - MB + 20} textAnchor="middle" className="chart-tick">{t}</text>
      ))}
      {[0, 2, 4, 6, 8, 10].map((p) => (
        <g key={p}>
          <line x1={ML} x2={W - MR} y1={sy(p)} y2={sy(p)} className="chart-grid faint" />
          <text x={ML - 8} y={sy(p) + 3.5} textAnchor="end" className="chart-tick">{p}</text>
        </g>
      ))}
      <line x1={ML} x2={W - MR} y1={sy(0)} y2={sy(0)} className="chart-axis" />
      <line x1={ML} x2={ML} y1={MT} y2={sy(0)} className="chart-axis" />
      <text x={ML + (W - ML - MR) / 2} y={H - 8} textAnchor="middle" className="chart-axis-label">Temperature (°C)</text>
      <text x={16} y={MT + (H - MT - MB) / 2} textAnchor="middle" className="chart-axis-label" transform={`rotate(-90 16 ${MT + (H - MT - MB) / 2})`}>
        Pressure (GPa)
      </text>
      <text x={W - MR - 6} y={MT + 14} textAnchor="end" className="pt-watermark">SCHEMATIC · NOT TO SCALE</text>
    </svg>
  )
}

export function GeologyTab() {
  const mineral = useActiveMineral()
  const geo = mineral.geology
  // The P–T diagram is a SiO2 phase diagram, not a generic stability plot.
  const isSilica = mineral.formula === 'SiO2'

  if (!geo) {
    return (
      <div className="tab-grid">
        <Reveal className="card wide">
          <div className="empty-state">
            <h3>No geological context for this record</h3>
            <p>
              Occurrence, varieties, uses and locality summaries are curated per mineral and
              bundled with the reference species. Imported CIF files provide structural data only.
            </p>
          </div>
        </Reveal>
      </div>
    )
  }

  return (
    <div className="tab-grid">
      <Reveal className="card wide">
        <header className="card-head">
          <h3>Occurrence</h3>
          <ProvenanceBadge provenance={geo.provenance} compact />
        </header>
        <div className="occurrence-grid">
          {geo.occurrence.map((o) => (
            <div key={o.title} className="occurrence-card">
              <h4>{o.title}</h4>
              <p>{o.text}</p>
            </div>
          ))}
        </div>
        <p className="body-text">{geo.formation}</p>
      </Reveal>

      <Reveal className="card wide" delay={60}>
        <header className="card-head">
          <h3>Stability &amp; phase relations</h3>
          <div className="badge-row">
            <ProvenanceBadge provenance={geo.stabilityNote.provenance} compact />
            {isSilica && <ProvenanceBadge provenance={SCHEMATIC} compact />}
          </div>
        </header>
        <p className="callout">
          <strong>{geo.stabilityNote.label}:</strong> {geo.stabilityNote.value}
          {geo.stabilityNote.note ? ` ${geo.stabilityNote.note}` : ''}
        </p>
        {isSilica && (
          <>
            <PTDiagram />
            <p className="dim small">
              Schematic SiO₂ phase diagram after Hemley, Prewitt &amp; Kingma (1994). Boundaries are
              simplified and not to scale; consult the primary reference for quantitative phase relations.
            </p>
          </>
        )}
      </Reveal>

      {geo.polymorphs.length > 0 && (
        <Reveal className="card wide" delay={90}>
          <header className="card-head">
            {/* Quartz's polymorph fields come from Hemley, not from the encyclopedic block. */}
            <h3>{isSilica ? 'SiO₂ polymorphs' : 'Polymorphs'}</h3>
            <ProvenanceBadge provenance={isSilica ? geo.stabilityNote.provenance : geo.provenance} compact />
          </header>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Polymorph</th><th>Formula</th><th>Stability</th></tr>
              </thead>
              <tbody>
                {geo.polymorphs.map((p) => (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td><Formula formula={p.formula} /></td>
                    <td className="dim">{p.stability}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Reveal>
      )}

      {geo.varieties.length > 0 && (
        <Reveal className="card wide" delay={120}>
          <header className="card-head">
            <h3>Varieties &amp; color causes</h3>
            <ProvenanceBadge provenance={geo.provenance} compact />
          </header>
          <div className="variety-grid">
            {geo.varieties.map((v) => (
              <div key={v.name} className="variety-card">
                <span className="variety-swatch" style={{ background: v.color }} />
                <div>
                  <strong>{v.name}</strong>
                  <p className="dim small">{v.cause}</p>
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      )}

      {geo.uses.length > 0 && (
        <Reveal className="card" delay={150}>
          <header className="card-head">
            <h3>Uses</h3>
            <ProvenanceBadge provenance={geo.provenance} compact />
          </header>
          <ul className="plain-list">
            {geo.uses.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        </Reveal>
      )}

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>Notable localities</h3>
          <ProvenanceBadge provenance={geo.provenance} compact />
        </header>
        <ul className="plain-list locality-list">
          {geo.localities.map((l) => (
            <li key={l.name}>
              <strong>{l.name}</strong>
              <span className="dim small">{l.note}</span>
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  )
}