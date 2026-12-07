import { useActiveMineral, useStore } from '../../state/store'
import { REFERENCES } from '../../data/references'
import type { Provenance } from '../../types/mineral'
import { ProvenanceBadge, ProvenanceLegend } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const METHODS: { title: string; formula: string; detail: string; kind: Provenance['kind'] }[] = [
  {
    title: 'Symmetry expansion',
    formula: 'r′ = R·r + t (mod 1)',
    detail: 'Each CIF symmetry operation is applied to every asymmetric site; periodic images are deduplicated with a fractional-coordinate tolerance of 0.005.',
    kind: 'calculated',
  },
  {
    title: 'Bond detection',
    formula: 'd ≤ 1.25 × (r꜀ₒᵥ,ᵢ + rₒᵥ,ⱼ), d > 0.4 Å',
    detail: 'Geometric criterion using Cordero (2008) covalent radii. Periodic surface completion adds one shell of bonded images so surface coordination is complete.',
    kind: 'calculated',
  },
  {
    title: 'Calculated density',
    formula: 'ρ = Z·M / (Nₐ·V·10⁻²⁴)',
    detail: 'Z from the CIF, M from IUPAC 2021 atomic weights, V the cell volume in Å³. Shown alongside the diffraction density reported in the CIF.',
    kind: 'calculated',
  },
  {
    title: 'd-spacings & Bragg angles',
    formula: '1/d² = hᵀ·G*·h · 2θ = 2·asin(λ/2d)',
    detail: 'Reciprocal metric tensor G* = G⁻¹ from the imported lattice; Cu Kα λ = 1.5406 Å. Peak positions only — no structure factors, no systematic-absence filtering.',
    kind: 'calculated',
  },
  {
    title: 'Raman band shape',
    formula: 'pV(x) = 0.7·G(x) + 0.3·L(x)',
    detail: 'Pseudo-Voigt profiles drawn at the sourced band positions with illustrative heights and widths. The curve is a teaching aid, not a measured spectrum.',
    kind: 'illustrative',
  },
  {
    title: 'Phase diagram',
    formula: 'P–T schematic',
    detail: 'SiO₂ polymorph fields simplified after Hemley et al. (1994); boundaries approximate, not to scale.',
    kind: 'illustrative',
  },
]

export function DataPage() {
  const mineral = useActiveMineral()
  const setPage = useStore((s) => s.setPage)

  const blocks: { label: string; prov: Provenance }[] = [
    { label: 'Crystal structure (cell, sites, symmetry, ADPs)', prov: mineral.structure.provenance },
  ]
  if (mineral.raman) {
    blocks.push(
      { label: 'Raman band positions', prov: mineral.raman.positionsProvenance },
      { label: 'Raman mode symmetries & numbering', prov: mineral.raman.symmetryProvenance },
      { label: 'Raman curve, intensities & widths', prov: mineral.raman.shapeProvenance },
    )
  }
  if (mineral.properties) {
    blocks.push(
      { label: 'Physical & optical properties', prov: mineral.properties.hardness.provenance },
      { label: 'Bonding description', prov: mineral.properties.bonding.provenance },
    )
  }
  if (mineral.geology) {
    blocks.push(
      { label: 'Occurrence, varieties, uses, localities', prov: mineral.geology.provenance },
      { label: 'Polymorph stability fields', prov: mineral.geology.stabilityNote.provenance },
    )
  }

  return (
    <div className="page data-page">
      <Reveal>
        <header className="page-head">
          <h1>Data &amp; sources</h1>
          <p className="dim">
            Every numeric value in MineralVerse carries a provenance label. Nothing is invented:
            experimental and literature values are cited, derived values are computed live from the
            imported cell, and schematic content is explicitly marked illustrative.
          </p>
        </header>
      </Reveal>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>Provenance system</h3>
        </header>
        <ProvenanceLegend />
      </Reveal>

      <Reveal className="card" delay={100}>
        <header className="card-head">
          <h3>Provenance map · {mineral.name}</h3>
        </header>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>Data block</th><th>Kind</th><th>Source</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {blocks.map((b) => (
                <tr key={b.label}>
                  <td>{b.label}</td>
                  <td><ProvenanceBadge provenance={b.prov} compact withSource={false} /></td>
                  <td className="mono small">{b.prov.source}</td>
                  <td className="dim small">{b.prov.detail ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>

      <Reveal className="card" delay={140}>
        <header className="card-head">
          <h3>Methods</h3>
          <span className="dim small">how derived values are produced</span>
        </header>
        <div className="methods-grid">
          {METHODS.map((m) => (
            <div key={m.title} className="method-card">
              <div className="method-head">
                <strong>{m.title}</strong>
                <ProvenanceBadge provenance={{ kind: m.kind, source: '' }} compact withSource={false} />
              </div>
              <code className="mono method-formula">{m.formula}</code>
              <p className="dim small">{m.detail}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>References</h3>
          <span className="dim small">{REFERENCES.length} sources</span>
        </header>
        <ol className="reference-list">
          {REFERENCES.map((r) => (
            <li key={r.id} className="reference-item">
              <p className="reference-citation">{r.citation}</p>
              <p className="dim small">{r.usedFor}</p>
              <div className="reference-links">
                {r.doi && (
                  <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noreferrer noopener">
                    doi:{r.doi}
                  </a>
                )}
                {r.url && (
                  <a href={r.url} target="_blank" rel="noreferrer noopener">
                    {r.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  </a>
                )}
                {r.accessed && <span className="dim small">accessed {r.accessed}</span>}
              </div>
            </li>
          ))}
        </ol>
      </Reveal>

      <Reveal className="card" delay={220}>
        <header className="card-head">
          <h3>Architecture &amp; extensibility</h3>
        </header>
        <ul className="plain-list">
          <li><strong>Schema-first:</strong> all data lives in <code className="mono">MineralRecord v1.0.0</code> (JSON Schema downloadable on the Import page); visualization never stores scientific values.</li>
          <li><strong>One CIF pipeline:</strong> bundled quartz and user uploads share the same tokenizer → symmetry expansion → validation path, so imported records behave identically.</li>
          <li><strong>Ready for validated CIFs:</strong> the parser handles quoted strings, semicolon blocks, standard uncertainties, anisotropic ADPs and ~230 space-group settings; richer validation (bond-valence sums, ADP positive-definiteness) is the next milestone.</li>
          <li><strong>Comparison by construction:</strong> the Compare page reads schema fields only — new minerals appear there automatically.</li>
        </ul>
        <button type="button" className="btn ghost small" onClick={() => setPage('import')}>
          Go to Import &amp; schema downloads →
        </button>
      </Reveal>

      <Reveal className="card disclaimer" delay={260}>
        <p className="small">
          <strong>Prototype disclaimer.</strong> MineralVerse is a research-preview tool. Curated
          values were transcribed from the cited sources and checked against the deposited CIF,
          but always verify against the primary literature before using them in publications or
          quantitative work. Illustrative content (schematic spectra, phase diagram) must never be
          read as measured data.
        </p>
      </Reveal>
    </div>
  )
}