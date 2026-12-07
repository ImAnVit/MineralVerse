import { useEffect, useState } from 'react'
import { fmtFixed } from '../../lib/format'
import {
  FORSTERITE_REPLICATION_LIMITATIONS,
  FORSTERITE_REPLICATION_METRICS,
  evaluateForsteriteMgReplication,
  type ForsteriteDeterminationResult,
  type ForsteriteMgReplicationResult,
  type ForsteriteMetricResult,
  type ForsteriteSiteObservation,
} from '../../lib/forsteriteMgReplication'
import { DISTORTION_NOTE } from '../../lib/polyhedral'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = {
  kind: 'calculated' as const,
  source: 'This app · P1.32 registered replication',
}

function outcomeLabel(outcome: string): string {
  return outcome === 'not-evaluable' ? 'not evaluable' : outcome.replaceAll('-', ' ')
}

function metricValue(metric: ForsteriteMetricResult, site: 'mg1' | 'mg2'): string {
  return metric.outcome === 'not-evaluable' ? '—' : metric[site].toFixed(metric.decimals)
}

function SiteDetails({ site }: { site: ForsteriteSiteObservation }) {
  return (
    <details className="card inv-sample">
      <summary>
        <strong>{site.label}</strong> · site {site.siteIndex} · multiplicity {site.multiplicity} ·{' '}
        {site.bonds.length} Mg–O bonds · {site.angles.length} cis angles
      </summary>
      <p className="dim small">
        Oxygen-only CN6. Stabilizers: <span className="mono">{site.stabilizers.join('; ')}</span>.
        Multiplicity is crystallographic context, not an independent sample count.
      </p>
      <h4 className="inv-subhead">Mg–O bond lengths</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{site.label} Mg–O bond lengths</caption>
          <thead><tr><th>Bond</th><th>O site</th><th>O label</th><th>Length (Å)</th></tr></thead>
          <tbody>
            {site.bonds.map((bond, index) => (
              <tr key={`${bond.ligandSiteIndex}-${index}`}>
                <td className="mono">{index + 1}</td>
                <td className="mono">{bond.ligandSiteIndex}</td>
                <td className="mono">{bond.label}</td>
                <td className="mono">{fmtFixed(bond.length, 9)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="inv-subhead">Twelve topologically identified cis angles</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{site.label} O–Mg–O cis angles</caption>
          <thead><tr><th>Angle</th><th>Ligand pair</th><th>Angle (°)</th></tr></thead>
          <tbody>
            {site.angles.map((angle) => (
              <tr key={`${angle.firstLigand}-${angle.secondLigand}`}>
                <td className="mono">{angle.firstLigand + 1}–{angle.secondLigand + 1}</td>
                <td className="mono">O{angle.firstLigand + 1}–Mg–O{angle.secondLigand + 1}</td>
                <td className="mono">{fmtFixed(angle.degrees, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim small">
        Trans ligand pairs: {site.transPairs.map(([a, b]) => `${a + 1}–${b + 1}`).join(', ')}.
        These are excluded from σ² by octahedral topology, not by angle proximity.
      </p>
    </details>
  )
}

function DeterminationCard({ determination }: { determination: ForsteriteDeterminationResult }) {
  return (
    <Reveal className="card">
      <header className="card-head">
        <h3>{determination.sampleName} · {outcomeLabel(determination.overall)}</h3>
        <ProvenanceBadge
          provenance={{ kind: 'experimental', source: `COD ${determination.codId}` }}
          compact
        />
      </header>
      <p><strong>{determination.synthesis}</strong></p>
      <p className="dim small">{determination.publication}</p>
      <p className="mono small">
        COD {determination.codId}
        {determination.amcsdId ? ` · AMCSD ${determination.amcsdId}` : ''} · revision{' '}
        {determination.revision} ({determination.revisionDate}) · {determination.temperature}
        {determination.pressure ? ` · ${determination.pressure}` : ' · pressure not stated'}
      </p>
      <p className="mono inv-hash">SHA-256 {determination.sha256}</p>
      <p className="dim small">Bundled file: {determination.fileName}. Hash verified: {determination.hashVerified ? 'yes' : 'no'}.</p>

      <h4 className="inv-subhead">Structural validation</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{determination.sampleName} structural gates</caption>
          <thead><tr><th>Gate</th><th>Outcome</th><th>Evidence</th></tr></thead>
          <tbody>
            {determination.validation.checks.map((validation) => (
              <tr key={validation.id}>
                <td>{validation.label}</td>
                <td>{validation.passed ? 'Pass' : 'Fail'}</td>
                <td>{validation.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {determination.reason && <p className="inv-warning">{determination.reason}</p>}

      {determination.sites && determination.metrics.length > 0 && (
        <>
          <h4 className="inv-subhead">Mg1/Mg2 metric values and individual ranking outcomes</h4>
          <div className="table-scroll">
            <table className="data-table inv-table">
              <caption className="sr-only">{determination.sampleName} Mg distortion metrics</caption>
              <thead>
                <tr><th>Metric</th><th>Unit</th><th>Mg1</th><th>Mg2</th><th>Higher value</th><th>Expected</th><th>Outcome</th></tr>
              </thead>
              <tbody>
                {determination.metrics.map((metric) => (
                  <tr key={metric.id}>
                    <td>{metric.label} ({metric.symbol})</td>
                    <td>{metric.unit}</td>
                    <td className="mono">{metricValue(metric, 'mg1')}</td>
                    <td className="mono">{metricValue(metric, 'mg2')}</td>
                    <td>{metric.observed === 'tie' ? 'Tie' : metric.observed}</td>
                    <td>{metric.expected}</td>
                    <td>{outcomeLabel(metric.outcome)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dim small">
            Si–O sanity gate minimum: {determination.minSiOAngstrom?.toFixed(6)} Å.
            Values are computed at full precision; rounding is display-only.
          </p>
          <div className="inv-sample-grid">
            <SiteDetails site={determination.sites.mg1} />
            <SiteDetails site={determination.sites.mg2} />
          </div>
        </>
      )}
    </Reveal>
  )
}

function ComparisonTable({ determinations }: { determinations: ForsteriteDeterminationResult[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table inv-table">
        <caption className="sr-only">Reference versus PFO versus RFO metric values and outcomes</caption>
        <thead>
          <tr>
            <th>Metric</th>
            {determinations.map((determination) => (
              <th key={determination.id}>{determination.sampleName}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FORSTERITE_REPLICATION_METRICS.map((definition) => (
            <tr key={definition.id}>
              <td>{definition.label} ({definition.symbol})</td>
              {determinations.map((determination) => {
                const metric = determination.metrics.find((candidate) => candidate.id === definition.id)
                return (
                  <td key={determination.id} className="mono">
                    {metric
                      ? `Mg1 ${metricValue(metric, 'mg1')} · Mg2 ${metricValue(metric, 'mg2')} · ${outcomeLabel(metric.outcome)}`
                      : 'not evaluable'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function ForsteriteMgReplicationResultView({ result }: { result: ForsteriteMgReplicationResult }) {
  return (
    <section aria-labelledby="forsterite-replication-title">
      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 6</span>
          <h2 id="forsterite-replication-title">Registered forsterite Mg1/Mg2 replication</h2>
          <p className="dim">P1.32 · one reference + two independently synthesised determinations · point estimates only</p>
        </header>
        <div className="inv-question">
          <span className="inv-tag">Research question</span>
          <p>{result.question}</p>
        </div>
        <div className="inv-rule-grid">
          <div><span>Observation unit</span><strong>Three determinations; two Mg sites each</strong></div>
          <div><span>Expected rankings</span><strong>Δ: Mg2 &gt; Mg1; λ and σ²: Mg1 &gt; Mg2</strong></div>
          <div><span>Structural gates</span><strong>Hash, Pnma, correspondence, oxygen-only CN6, topology, Si–O</strong></div>
          <div><span>Decision</span><strong>Every metric and every determination must pass</strong></div>
        </div>
      </Reveal>

      <Reveal className="card" delay={80}>
        <header className="card-head">
          <h3>R · Frozen sample and provenance</h3>
          <span className="dim small">no symmetry copies counted as specimens</span>
        </header>
        <p>
          The reference is COD 9000319. PFO (COD 1572968) and RFO (COD 1572969) are separate
          independently synthesised specimens from one 2024 study. CFO, HFO and COD 9000535 are
          excluded and do not increase sample size.
        </p>
      </Reveal>

      <Reveal delay={120}>
        <div className="inv-sample-grid">
          {result.determinations.map((determination) => (
            <DeterminationCard determination={determination} key={determination.id} />
          ))}
        </div>
      </Reveal>

      <Reveal className="card" delay={160}>
        <header className="card-head">
          <h3>S · Reference versus PFO versus RFO</h3>
          <ProvenanceBadge provenance={CALCULATED} compact />
        </header>
        <ComparisonTable determinations={result.determinations} />
        <p className="inv-emphasis">No raw metric magnitudes are pooled across determinations. No composite score is formed.</p>
      </Reveal>

      <Reveal className="card" delay={200}>
        <header className="card-head">
          <h3>T · Overall point-estimate replication</h3>
          <span className="dim small">registered decision rule</span>
        </header>
        <div className={`inv-verdict ${result.overall === 'supported' ? 'consistent' : 'insufficient-contrast'}`}>
          <span className="inv-verdict-label">Overall point-estimate replication</span>
          <strong>{result.overall === 'supported' ? 'Supported' : 'Not supported'}</strong>
          <p>{result.interpretation}</p>
        </div>
        <p>
          A determination is reproduced only if all three individual metrics match their registered
          ordering. A failed structural gate makes that determination not evaluable; a valid but
          different ordering is not reproduced.
        </p>
      </Reveal>

      <Reveal className="card" delay={240}>
        <header className="card-head">
          <h3>U · Frozen method and limitations</h3>
          <span className="dim small">production definitions reused unchanged</span>
        </header>
        <ul className="inv-method">
          <li>Each CIF is hashed before any geometry is analysed. All three hashes must pass before the registered analysis proceeds.</li>
          <li>Mg1 is the inversion site and Mg2 the corresponding mirror site, each multiplicity 4. The alternative Mg2 z = 0.75 representation is accepted as the same crystallographic site.</li>
          <li>Mg–O cutoff: {result.mgOCutoff.toFixed(4)} Å. Both sites must be oxygen-only CN6.</li>
          <li>Each octahedron must have a unique topology with three trans pairs and twelve topologically identified cis angles.</li>
          <li>The mandatory Si–O sanity gate is {result.siOGate.min.toFixed(2)}–{result.siOGate.max.toFixed(2)} Å for all four bonds at the single Si site.</li>
          <li>Geometry: {result.supercell}. Bond criterion: {result.bondCriterion}.</li>
          <li>{DISTORTION_NOTE}</li>
          <li>The independent verifier reads the frozen CIF files directly and imports no production geometry or analysis module. Numerical comparison tolerances are reproducibility checks, not scientific uncertainties.</li>
        </ul>
        <h4 className="inv-subhead">Limitations</h4>
        <ul className="inv-method">
          {FORSTERITE_REPLICATION_LIMITATIONS.map((limitation) => <li key={limitation}>{limitation}</li>)}
        </ul>
      </Reveal>
    </section>
  )
}

export function ForsteriteMgReplicationInvestigation() {
  const [result, setResult] = useState<ForsteriteMgReplicationResult | null>(null)

  useEffect(() => {
    let active = true
    setResult(null)
    evaluateForsteriteMgReplication().then((value) => {
      if (active) setResult(value)
    })
    return () => { active = false }
  }, [])

  if (result) return <ForsteriteMgReplicationResultView result={result} />
  return (
    <section aria-labelledby="forsterite-replication-title">
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 6</span>
        <h2 id="forsterite-replication-title">Registered forsterite Mg1/Mg2 replication</h2>
        <p className="dim">P1.32 · verifying three frozen CIF identities and structural gates…</p>
      </header>
    </section>
  )
}
