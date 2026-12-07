import { useEffect, useState } from 'react'
import { fmtFixed } from '../../lib/format'
import {
  SITE_SYMMETRY_DISTORTION_QUESTION,
  SITE_SYMMETRY_DISTORTION_REGISTRATION,
  evaluateSiteSymmetryDistortion,
  type MetricSummary,
  type SiteSymmetryDistortionObservation,
  type SiteSymmetryDistortionResult,
} from '../../lib/siteSymmetryDistortion'
import { useStore } from '../../state/store'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = { kind: 'calculated' as const, source: 'This app · P1.38 registered analysis' }
const METRIC_IDS = ['delta', 'lambda', 'sigma2'] as const
const METRIC_LABELS = { delta: 'Δ (%)', lambda: 'λ', sigma2: 'σ² (degree²)' }

function metricText(summary: MetricSummary): string {
  return summary.count === 0 ? 'not applicable' : `${fmtFixed(summary.min!, 6)}–${fmtFixed(summary.max!, 6)} (n=${summary.count})`
}

function environment(site: SiteSymmetryDistortionObservation): string {
  if (!site.coordination) return `unsupported CN ${site.unsupportedCoordination ?? '—'}`
  const ligands = site.coordination.ligandCounts.map((ligand) => `${ligand.element}${ligand.count}`).join('')
  return `${site.coordination.kind} ${ligands}`
}

function ObservationTable({ sites, excluded = false }: { sites: SiteSymmetryDistortionObservation[]; excluded?: boolean }) {
  return (
    <div className="table-scroll">
      <table className="data-table inv-table">
        <caption className="sr-only">{excluded ? 'Excluded crystallographic sites' : 'Eligible crystallographic site observations'}</caption>
        <thead><tr>
          <th>Mineral</th><th>Site</th><th>Element</th><th>Symmetry</th><th>Order</th><th>Status</th>
          <th>Environment</th>{excluded ? <th>Exclusion reason</th> : <><th>Δ (%)</th><th>λ</th><th>σ² (degree²)</th></>}
        </tr></thead>
        <tbody>{sites.map((site) => (
          <tr key={`${site.mineralId}-${site.siteIndex}`}>
            <td>{site.mineralName}</td><td className="mono">{site.siteLabel} · {site.siteIndex}</td><td>{site.element}</td>
            <td className="mono">{site.symmetry.classification ?? '—'}</td><td className="mono">{site.symmetry.stabilizerOrder}</td>
            <td>{site.symmetry.status}</td><td>{environment(site)}</td>
            {excluded ? <td>{site.exclusionReasons.join(' ')}</td> : <>
              <td className="mono">{site.metrics ? fmtFixed(site.metrics.delta, 9) : '—'}</td>
              <td className="mono">{site.metrics?.lambda == null ? '—' : fmtFixed(site.metrics.lambda, 12)}</td>
              <td className="mono">{site.metrics ? fmtFixed(site.metrics.sigma2, 9) : '—'}</td>
            </>}
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

export function SiteSymmetryDistortionResultView({ result }: { result: SiteSymmetryDistortionResult }) {
  return (
    <section aria-labelledby="site-symmetry-distortion-title">
      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 8</span>
          <h2 id="site-symmetry-distortion-title">Site symmetry vs. polyhedral distortion</h2>
          <p className="dim">P1.38 · nine frozen determinations · descriptive comparison only</p>
        </header>
        <div className="inv-question"><span className="inv-tag">Research question</span><p>{SITE_SYMMETRY_DISTORTION_QUESTION}</p></div>
        <div className="inv-rule-grid">
          <div><span>Observation unit</span><strong>One crystallographic asymmetric site</strong></div>
          <div><span>Metrics</span><strong>Δ, λ and σ² remain separate</strong></div>
          <div><span>Comparison</span><strong>Polyhedral kind + central species + exact ligand chemistry</strong></div>
          <div><span>Inference boundary</span><strong>No composite score, significance test or causal claim</strong></div>
        </div>
      </Reveal>

      {result.status === 'not-evaluable' ? (
        <Reveal className="card"><div className="inv-verdict not-evaluable">
          <span className="inv-verdict-label">Overall result</span><strong>NOT EVALUABLE</strong><p>{result.reason}</p>
        </div></Reveal>
      ) : (
        <>
          <Reveal className="card" delay={80}>
            <header className="card-head"><h3>R · Frozen corpus and eligibility</h3><ProvenanceBadge provenance={CALCULATED} compact /></header>
            <p><strong>{result.verdict}</strong> — {result.siteCount} asymmetric sites, {result.eligibleSiteCount} eligible observations and {result.excludedSiteCount} explicit exclusions across {result.mineralCount} minerals.</p>
            <ul className="inv-method">{result.eligibility.map((rule) => <li key={rule}>{rule}</li>)}</ul>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Frozen source identities</caption>
              <thead><tr><th>Source</th><th>File</th><th>Bytes</th><th>SHA-256</th><th>Identity</th></tr></thead>
              <tbody>{result.sourceChecks.map((source) => <tr key={source.id}>
                <td>{source.id}</td><td className="mono">{source.fileName}</td><td className="mono">{source.actualByteLength}</td>
                <td className="mono inv-hash">{source.actualSha256}</td><td>{source.hashVerified && source.byteLengthVerified ? 'verified' : 'failed'}</td>
              </tr>)}</tbody>
            </table></div>
          </Reveal>

          <Reveal className="card" delay={120}>
            <header className="card-head"><h3>S · Eligible site observations</h3><span className="dim small">symmetry copies are not independent observations</span></header>
            <ObservationTable sites={result.eligibleObservations} />
            <p className="dim small">A dash for λ marks the existing trigonal-oxyanion metric as not applicable, not zero. Values are calculated at full precision; displayed rounding is cosmetic.</p>
          </Reveal>

          <Reveal className="card" delay={160}>
            <header className="card-head"><h3>T · Chemistry-matched strata</h3><span className="dim small">no comparison across unlike coordination environments</span></header>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Chemistry-matched site-symmetry strata</caption>
              <thead><tr><th>Stratum</th><th>Sites</th><th>Minerals</th><th>Classes</th><th>Metric ordering</th><th>Adequate</th></tr></thead>
              <tbody>{result.strata.map((stratum) => <tr key={stratum.id}>
                <td className="mono">{stratum.id}<br /><span className="dim small">{stratum.label}</span></td>
                <td className="mono">{stratum.siteCount}</td><td className="mono">{stratum.mineralCount}</td>
                <td>{stratum.symmetryClasses.map((group) => `${group.classification} (n=${group.siteCount})`).join(', ')}</td>
                <td>{stratum.orderingConsistency}</td><td>{stratum.adequate ? 'yes' : 'no'}</td>
              </tr>)}</tbody>
            </table></div>
            <h4 className="inv-subhead">Separate metric ranges by symmetry class</h4>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Metric ranges within each stratum and symmetry class</caption>
              <thead><tr><th>Stratum</th><th>Class / order</th><th>Sites</th>{METRIC_IDS.map((metric) => <th key={metric}>{METRIC_LABELS[metric]}</th>)}</tr></thead>
              <tbody>{result.strata.flatMap((stratum) => stratum.symmetryClasses.map((group) => <tr key={`${stratum.id}-${group.classification}`}>
                <td className="mono">{stratum.id}</td><td className="mono">{group.classification} / {group.stabilizerOrder}</td><td className="mono">{group.siteCount}</td>
                {METRIC_IDS.map((metric) => <td className="mono" key={metric}>{metricText(group.metrics[metric])}</td>)}
              </tr>))}</tbody>
            </table></div>
          </Reveal>

          <Reveal className="card" delay={200}>
            <header className="card-head"><h3>U · Findings and conclusion</h3><span className="dim small">scientific outcome: {result.scientificOutcome}</span></header>
            <div className={`inv-verdict ${result.verdict === 'NO-GO' ? 'insufficient-contrast' : 'consistent'}`}>
              <span className="inv-verdict-label">Registered verdict</span><strong>{result.verdict}</strong>
              <p>Primary stratum: <span className="mono">{result.primaryStratumId ?? 'none'}</span>. Supporting strata: <span className="mono">{result.supportingStratumIds.join(', ') || 'none'}</span>.</p>
            </div>
            <ul className="inv-method">{result.findings.map((finding) => <li key={finding}>{finding}</li>)}</ul>
            {result.sameClassComparisons.length > 0 && <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Same-class cross-mineral variation</caption>
              <thead><tr><th>Stratum</th><th>Class</th><th>Minerals / sites</th>{METRIC_IDS.map((metric) => <th key={metric}>{METRIC_LABELS[metric]}</th>)}</tr></thead>
              <tbody>{result.sameClassComparisons.map((comparison) => <tr key={`${comparison.stratumId}-${comparison.classification}`}>
                <td className="mono">{comparison.stratumId}</td><td className="mono">{comparison.classification}</td>
                <td>{comparison.siteRefs.map((site) => `${site.mineralName}:${site.siteLabel}`).join(', ')}</td>
                {METRIC_IDS.map((metric) => <td className="mono" key={metric}>{metricText(comparison.metrics[metric])}</td>)}
              </tr>)}</tbody>
            </table></div>}
          </Reveal>

          <Reveal className="card" delay={240}>
            <header className="card-head"><h3>V · Exclusions, rules and limitations</h3><span className="dim small">no fabricated values</span></header>
            <ObservationTable sites={result.exclusions} excluded />
            <h4 className="inv-subhead">Registered comparison rules</h4>
            <ul className="inv-method">{result.comparisonRules.map((rule) => <li key={rule}>{rule}</li>)}</ul>
            <h4 className="inv-subhead">Metric definitions</h4>
            <ul className="inv-method">{result.metricDefinitions.map((metric) => <li key={metric.id}><strong>{metric.label} ({metric.symbol})</strong> — {metric.definition}; unit {metric.unit}.</li>)}</ul>
            <h4 className="inv-subhead">Independent verification</h4>
            <p>Run <span className="mono">npm run verify:p1.38</span>. The standalone CIF/geometry verifier recomputes canonical observations and the comparator independently reaggregates strata and the verdict; accepted status is PASS with zero discrepancies.</p>
            <h4 className="inv-subhead">Limitations</h4>
            <ul className="inv-method">{result.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
          </Reveal>
        </>
      )}
    </section>
  )
}

export function SiteSymmetryDistortionInvestigation() {
  const minerals = useStore((state) => state.minerals)
  const [result, setResult] = useState<SiteSymmetryDistortionResult | null>(null)
  useEffect(() => {
    let active = true
    setResult(null)
    const records = minerals.filter((record) => SITE_SYMMETRY_DISTORTION_REGISTRATION.some((source) => source.id === record.id))
    evaluateSiteSymmetryDistortion(records).then((value) => { if (active) setResult(value) })
    return () => { active = false }
  }, [minerals])
  if (result) return <SiteSymmetryDistortionResultView result={result} />
  return (
    <section aria-labelledby="site-symmetry-distortion-title">
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 8</span>
        <h2 id="site-symmetry-distortion-title">Site symmetry vs. polyhedral distortion</h2>
        <p className="dim">P1.38 · verifying the nine frozen CIFs and asymmetric-site inventories…</p>
      </header>
    </section>
  )
}
