import { useMemo } from 'react'
import { useStore } from '../../state/store'
import type { MineralRecord } from '../../types/mineral'
import { densityFromCell } from '../../lib/crystal'
import { molarMass } from '../../lib/chemistry'
import { fmtFixed } from '../../lib/format'
import {
  siteEnvironments,
  type ElementCount,
  type SiteEnvironment,
} from '../../lib/environment'
import { DISTORTION_NOTE, distortionAnalysis, type DistortionAnalysis, type PolyhedralKind } from '../../lib/polyhedral'
import { PLANNED_MINERALS } from '../../data/quartz'
import { Formula } from '../ui/primitives'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

interface Row {
  label: string
  get: (m: MineralRecord) => string
}

const rhoCalc = (m: MineralRecord): string => {
  if (!m.structure.z) return '—'
  return fmtFixed(densityFromCell(m.structure.z, molarMass(m.formula), m.structure.volume), 3)
}

const ROWS: Row[] = [
  { label: 'Formula', get: (m) => m.formula },
  { label: 'Crystal system', get: (m) => m.structure.crystalSystem },
  { label: 'Space group', get: (m) => `${m.structure.spaceGroupName}${m.structure.spaceGroupNumber ? ` (#${m.structure.spaceGroupNumber})` : ''}` },
  { label: 'a (Å)', get: (m) => fmtFixed(m.structure.lattice.a, 4) },
  { label: 'b (Å)', get: (m) => fmtFixed(m.structure.lattice.b, 4) },
  { label: 'c (Å)', get: (m) => fmtFixed(m.structure.lattice.c, 4) },
  { label: 'α (°)', get: (m) => fmtFixed(m.structure.lattice.alpha, 2) },
  { label: 'β (°)', get: (m) => fmtFixed(m.structure.lattice.beta, 2) },
  { label: 'γ (°)', get: (m) => fmtFixed(m.structure.lattice.gamma, 2) },
  { label: 'Cell volume (Å³)', get: (m) => fmtFixed(m.structure.volume, 2) },
  { label: 'Z', get: (m) => (m.structure.z !== null ? String(m.structure.z) : '—') },
  { label: 'Atoms in unit cell', get: (m) => String(m.structure.atoms.length) },
  { label: 'ρ calculated (g/cm³)', get: rhoCalc },
  { label: 'ρ from CIF (g/cm³)', get: (m) => fmtFixed(m.structure.densityDiffraction, 3) },
  { label: 'Hardness (Mohs)', get: (m) => m.properties?.hardness.value ?? '—' },
  { label: 'Density, literature (g/cm³)', get: (m) => m.properties?.density.value ?? '—' },
]

const ENV_PROVENANCE = { kind: 'calculated' as const, source: 'This app · deposited coordinates' }

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
}

function subscript(n: number): string {
  return String(n).split('').map((d) => SUBSCRIPTS[d] ?? d).join('')
}

function neighbourTally(counts: ElementCount[]): string {
  if (counts.length === 0) return 'no bonded neighbours'
  return counts.map(({ element, count }) => `${element}${subscript(count)}`).join('')
}

function bondRange(site: SiteEnvironment): string {
  if (site.distanceMin === null || site.distanceMax === null) return ''
  if (Math.abs(site.distanceMax - site.distanceMin) < 0.0005) {
    return ` · ${fmtFixed(site.distanceMin, 3)} Å`
  }
  return ` · ${fmtFixed(site.distanceMin, 3)}–${fmtFixed(site.distanceMax, 3)} Å`
}

const KIND_SHORT: Record<PolyhedralKind, string> = {
  tetrahedral: 'tetrahedral',
  octahedral: 'octahedral',
  'trigonal-oxyanion': 'trigonal oxyanion',
}

function distortionSuffix(analysis: DistortionAnalysis | null, siteIndex: number): string {
  const result = analysis?.sites.find((site) => site.siteIndex === siteIndex)?.result
  if (!result) return ''
  if (!result.supported) return ` · excluded (CN ${result.coordination}): ${result.reason}`
  const metrics = result.metrics
  const kind = KIND_SHORT[metrics.kind]
  const delta = ` · ${kind} · Δ ${fmtFixed(metrics.bondLengthDistortion, 2)}%`
  if (metrics.kind === 'trigonal-oxyanion') {
    return `${delta} · trig. dev. ${fmtFixed(metrics.angularVariance, 2)} °²`
  }
  return `${delta} · λ ${fmtFixed(metrics.quadraticElongation!, 4)} · σ² ${fmtFixed(metrics.angularVariance, 2)} °²`
}

function cationLine(site: SiteEnvironment, analysis: DistortionAnalysis | null): string {
  return `${site.label} · ×${site.multiplicity} · CN ${site.coordination} · ${neighbourTally(site.neighbourCounts)}${bondRange(site)}${distortionSuffix(analysis, site.siteIndex)}`
}

function anionLine(site: SiteEnvironment, analysis: DistortionAnalysis | null): string {
  return `${site.label} · ×${site.multiplicity} · ${neighbourTally(site.neighbourCounts)}${distortionSuffix(analysis, site.siteIndex)}`
}

function CellBars({ minerals }: { minerals: MineralRecord[] }) {
  const W = 920
  const rowH = 30
  const groupH = rowH * 2 + 26
  const H = 40 + minerals.length * groupH
  const ML = 150
  const MR = 90
  const maxVal = Math.max(...minerals.flatMap((m) => [m.structure.lattice.a, m.structure.lattice.c]))
  const bw = (v: number) => (v / maxVal) * (W - ML - MR)

  return (
    <svg className="cell-bars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="To-scale comparison of a and c lattice parameters">
      {minerals.map((m, i) => {
        const y0 = 30 + i * groupH
        const bars = [
          { key: 'a', v: m.structure.lattice.a, color: '#7dd3fc', y: y0 },
          { key: 'c', v: m.structure.lattice.c, color: '#c084fc', y: y0 + rowH },
        ]
        return (
          <g key={i}>
            <text x={ML - 12} y={y0 + rowH - 4} textAnchor="end" className="bar-name">{m.name}</text>
            {bars.map((b) => (
              <g key={b.key}>
                <text x={ML - 12} y={b.y + 19} textAnchor="end" className="bar-axis mono">{b.key}</text>
                <rect x={ML} y={b.y + 6} width={Math.max(2, bw(b.v))} height={18} rx="4" fill={b.color} opacity="0.85" />
                <text x={ML + Math.max(2, bw(b.v)) + 10} y={b.y + 20} className="bar-value mono">{fmtFixed(b.v, 3)} Å</text>
              </g>
            ))}
          </g>
        )
      })}
      <text x={ML} y={H - 6} className="dim chart-axis-label">bar length ∝ lattice parameter (shared scale)</text>
    </svg>
  )
}

export function ComparePage() {
  const minerals = useStore((s) => s.minerals)
  const slots = useStore((s) => s.compareSlots)
  const setCompareSlot = useStore((s) => s.setCompareSlot)
  const setActiveMineral = useStore((s) => s.setActiveMineral)

  const chosen = useMemo(
    () => slots.map((id) => minerals.find((m) => m.id === id) ?? null),
    [slots, minerals],
  )
  const filled = chosen.filter((m): m is MineralRecord => m !== null)
  const environments = useMemo(
    () => chosen.map((m) => (m ? siteEnvironments(m.structure) : null)),
    [chosen],
  )
  const firstEnvironment = environments.find((e) => e !== null) ?? null
  const distortions = useMemo(
    () => chosen.map((m) => (m ? distortionAnalysis(m.structure) : null)),
    [chosen],
  )

  return (
    <div className="page compare-page">
      <Reveal>
        <header className="page-head">
          <h1>Compare minerals</h1>
          <p className="dim">
            A schema-driven comparison surface. Every record — bundled or imported from CIF —
            participates through the same MineralRecord fields. Differences are highlighted.
          </p>
        </header>
      </Reveal>

      <div className="compare-slots">
        {chosen.map((m, i) => (
          <Reveal key={i} className={`card slot-card${m ? ' filled' : ''}`} delay={i * 70}>
            <div className="slot-head">
              <span className="slot-index mono">Slot {i + 1}</span>
              <select
                aria-label={`Comparison slot ${i + 1}`}
                value={m?.id ?? ''}
                onChange={(e) => setCompareSlot(i, e.target.value || null)}
              >
                <option value="">— empty —</option>
                {minerals.map((min) => (
                  <option key={min.id} value={min.id}>{min.name} · {min.formula}</option>
                ))}
              </select>
            </div>
            {m ? (
              <div className="slot-body">
                <Formula formula={m.formula} className="slot-formula" />
                <div className="slot-name">{m.name}</div>
                <div className="hud-chips">
                  <span className="chip">{m.structure.crystalSystem}</span>
                  <span className="chip mono">{m.structure.spaceGroupName}</span>
                </div>
                <dl className="slot-stats mono">
                  <div><dt>a</dt><dd>{fmtFixed(m.structure.lattice.a, 3)} Å</dd></div>
                  <div><dt>c</dt><dd>{fmtFixed(m.structure.lattice.c, 3)} Å</dd></div>
                  <div><dt>V</dt><dd>{fmtFixed(m.structure.volume, 1)} Å³</dd></div>
                  <div><dt>atoms</dt><dd>{m.structure.atoms.length}</dd></div>
                </dl>
                <ProvenanceBadge provenance={m.structure.provenance} compact />
                <button type="button" className="btn ghost small" onClick={() => setActiveMineral(m.id)}>
                  Open in Explorer →
                </button>
              </div>
            ) : (
              <p className="dim small slot-empty">
                Pick a mineral above, or import a CIF to add a new record to the library.
              </p>
            )}
          </Reveal>
        ))}
      </div>

      {filled.length >= 2 ? (
        <>
          <Reveal className="card" delay={120}>
            <header className="card-head">
              <h3>Property comparison</h3>
              <span className="dim small">amber cells differ between records</span>
            </header>
            <div className="table-scroll">
              <table className="data-table compare-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    {filled.map((m, i) => (
                      <th key={i}>{m.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => {
                    const values = filled.map((m) => row.get(m))
                    const differs = new Set(values).size > 1
                    return (
                      <tr key={row.label}>
                        <td>{row.label}</td>
                        {values.map((v, i) => (
                          <td key={i} className={`mono${differs ? ' diff' : ''}`}>{v}</td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Reveal>

          <Reveal className="card" delay={160}>
            <header className="card-head">
              <h3>Structural environments</h3>
              <ProvenanceBadge provenance={ENV_PROVENANCE} withSource={false} />
            </header>
            <p className="dim small environment-intro">
              Coordinate-derived coordination environments. Cation sites list their anionic
              ligands and bond-distance range; anion and group-centre sites list bonded
              neighbours by element. Supported tetrahedral, octahedral and trigonal oxyanion
              shells add their polyhedral distortion. Values describe the deposited
              structure, not a literature coordination table.
            </p>
            <div className="compare-slots environment-grid">
              {chosen.map((m, i) => {
                if (!m) return null
                const env = environments[i]
                if (!env) return null
                return (
                  <article className="env-panel" key={m.id}>
                    <header className="env-head">
                      <Formula formula={m.formula} className="slot-formula" />
                      <strong>{m.name}</strong>
                      <p className="dim small mono">
                        {m.structure.conditions ?? 'Conditions not stated'}
                      </p>
                    </header>
                    <section aria-label={`${m.name} cation environments`}>
                      <h4 className="env-label">Cation environments</h4>
                      {env.cationSites.length > 0 ? (
                        <ul className="env-list mono">
                          {env.cationSites.map((site) => (
                            <li key={site.siteIndex}>{cationLine(site, distortions[i])}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="dim small">No cation sites in this structure.</p>
                      )}
                    </section>
                    <section aria-label={`${m.name} anion environments`}>
                      <h4 className="env-label">Anion environments</h4>
                      {env.anionSites.length > 0 ? (
                        <ul className="env-list mono">
                          {env.anionSites.map((site) => (
                            <li key={site.siteIndex}>{anionLine(site, distortions[i])}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="dim small">No anion sites in this structure.</p>
                      )}
                    </section>
                    <p className="dim env-caveat">
                      {m.structure.provenance.detail ?? m.structure.provenance.source}
                    </p>
                  </article>
                )
              })}
            </div>
            {firstEnvironment && (
              <p className="dim small env-foot">
                {firstEnvironment.method} {firstEnvironment.bondCriterion}. Supercell:{' '}
                {firstEnvironment.supercell}. Computed from the deposited coordinates; the
                source file's reported bond geometry, where present, is not used here.
              </p>
            )}
            {firstEnvironment && <p className="dim small env-foot">{DISTORTION_NOTE}</p>}
          </Reveal>

          <Reveal className="card" delay={200}>
            <header className="card-head">
              <h3>Lattice parameters to scale</h3>
              <span className="dim small">a = ice · c = amethyst</span>
            </header>
            <CellBars minerals={filled} />
          </Reveal>
        </>
      ) : (
        <Reveal className="card" delay={120}>
          <div className="empty-state">
            <h3>Select at least two minerals to compare</h3>
            <p>
              The comparison table, difference highlighting and to-scale lattice chart activate
              once two slots are filled. Import additional CIF files to grow the library.
            </p>
          </div>
        </Reveal>
      )}

      <Reveal className="card" delay={200}>
        <header className="card-head">
          <h3>Roadmap · planned reference species</h3>
        </header>
        <div className="planned-row">
          {PLANNED_MINERALS.map((p) => (
            <span key={p.name} className="planned-chip" title="Planned for a future release — not yet bundled">
              <strong>{p.name}</strong>
              <Formula formula={p.formula} />
              <em>planned</em>
            </span>
          ))}
        </div>
        <p className="dim small">
          Each will ship with a verified reference CIF, curated properties and full provenance —
          the same pipeline used for α-quartz.
        </p>
      </Reveal>
    </div>
  )
}