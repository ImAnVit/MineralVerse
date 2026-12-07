import { useEffect, useState } from 'react'
import { fmtFixed } from '../../lib/format'
import {
  BERYL_GROSSULAR_ALO6_METRICS,
  BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES,
  BERYL_GROSSULAR_ALO6_QUESTION,
  BERYL_GROSSULAR_ALO6_REGISTRATION,
  evaluateBerylGrossularAlo6Contrast,
  formatSignedContrast,
  type Alo6Sample,
  type BerylGrossularAlo6Result,
} from '../../lib/berylGrossularAlo6Contrast'
import { useStore } from '../../state/store'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = { kind: 'calculated' as const, source: 'This app · P1.34a registered analysis' }
const CONCLUSION_LABELS = {
  'descriptive-contrast': 'Descriptive contrast',
  'numerical-tie': 'Numerical tie',
  'mixed-outcome': 'Mixed outcome',
  'not-evaluable': 'Not evaluable',
}

function ObservationCard({ sample }: { sample: Alo6Sample }) {
  return (
    <Reveal className="card inv-sample" delay={180}>
      <header className="card-head">
        <h3>{sample.name} · {sample.siteLabel}</h3>
        <span className="inv-tag mono">CN {sample.coordination}</span>
      </header>
      <p className="dim small">
        Al site index {sample.siteIndex}; multiplicity {sample.multiplicity}; oxygen sites {sample.oxygenSiteIndices.join(', ')}.
        Symmetry copies are not independent observations.
      </p>
      <p className="mono small">
        Shell volume {fmtFixed(sample.shellVolume, 9)} Å³; reference l₀ {fmtFixed(sample.metrics.referenceDistance!, 9)} Å.
      </p>
      <p className="dim small">
        Trans ligand pairs (one-based): {sample.transPairs.map(([a, b]) => `${a + 1}–${b + 1}`).join(', ')}.
      </p>
      <h4 className="inv-subhead">Six Al–O bond lengths</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{sample.name} Al–O bonds</caption>
          <thead><tr><th>Bond</th><th>O site</th><th>Label</th><th>Length (Å)</th></tr></thead>
          <tbody>{sample.bonds.map((bond, index) => (
            <tr key={`${bond.ligandSiteIndex}-${index}`}>
              <td className="mono">{index + 1}</td><td className="mono">{bond.ligandSiteIndex}</td>
              <td className="mono">{bond.label}</td><td className="mono">{fmtFixed(bond.length, 9)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="dim small">
        Bond statistics (Å): mean {fmtFixed(sample.bondStatistics.mean, 9)}; min {fmtFixed(sample.bondStatistics.min, 9)};
        max {fmtFixed(sample.bondStatistics.max, 9)}; range {fmtFixed(sample.bondStatistics.range, 9)}.
      </p>
      <h4 className="inv-subhead">Twelve O–Al–O cis angles</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{sample.name} topology-defined cis angles</caption>
          <thead><tr><th>Angle</th><th>Ligand pair</th><th>O labels</th><th>Angle (°)</th></tr></thead>
          <tbody>{sample.angles.map((angle, index) => (
            <tr key={`${angle.firstLigand}-${angle.secondLigand}`}>
              <td className="mono">{index + 1}</td><td className="mono">{angle.firstLigand + 1}–{angle.secondLigand + 1}</td>
              <td className="mono">{angle.firstLabel}–{angle.secondLabel}</td><td className="mono">{fmtFixed(angle.degrees, 6)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="dim small">
        Angle statistics (°): mean {fmtFixed(sample.angleStatistics.mean, 6)}; min {fmtFixed(sample.angleStatistics.min, 6)};
        max {fmtFixed(sample.angleStatistics.max, 6)}; range {fmtFixed(sample.angleStatistics.range, 6)}.
      </p>
      <h4 className="inv-subhead">Structural gates</h4>
      <ul className="inv-method">{sample.validation.checks.map((check) => (
        <li key={check.id}><strong>{check.label}: {check.passed ? 'pass' : 'fail'}.</strong> {check.detail}</li>
      ))}</ul>
    </Reveal>
  )
}

export function BerylGrossularAlo6ResultView({ result }: { result: BerylGrossularAlo6Result }) {
  return (
    <section aria-labelledby="beryl-grossular-alo6-title">
      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 7</span>
          <h2 id="beryl-grossular-alo6-title">Beryl–grossular AlO6 point-estimate contrast</h2>
          <p className="dim">P1.34a · two bundled determinations · descriptive comparison only</p>
        </header>
        <div className="inv-question"><span className="inv-tag">Research question</span><p>{BERYL_GROSSULAR_ALO6_QUESTION}</p></div>
        <div className="inv-rule-grid">
          <div><span>Observation unit</span><strong>One crystallographic AlO6 site per structure</strong></div>
          <div><span>Primary metric</span><strong>σ² primary; Δ and λ secondary</strong></div>
          <div><span>Comparison</span><strong>{result.status === 'evaluable' ? 'Grossular − beryl, separately by metric' : 'No metric values shown before validation'}</strong></div>
          <div><span>Inference boundary</span><strong>Point estimates; symmetry copies are not independent observations</strong></div>
        </div>
      </Reveal>

      {result.status === 'not-evaluable' ? (
        <Reveal className="card"><div className="inv-verdict not-evaluable">
          <span className="inv-verdict-label">Overall result</span><strong>Not evaluable</strong><p>{result.interpretation}</p>
        </div></Reveal>
      ) : (
        <>
          <Reveal className="card" delay={80}>
            <header className="card-head"><h3>R · Frozen sources and conditions</h3><ProvenanceBadge provenance={CALCULATED} compact /></header>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Frozen beryl and grossular source registrations</caption>
              <thead><tr><th>Source</th><th>Registration</th><th>Temperature</th><th>Pressure</th><th>Condition note</th></tr></thead>
              <tbody>{result.samples.map((sample) => (
                <tr key={sample.id}>
                  <td>{sample.name}<br /><span className="mono small">{sample.formula}</span></td>
                  <td>COD {sample.codId}<br />AMCSD {sample.amcsdId}<br /><span className="mono small">{sample.fileName}</span></td>
                  <td>{sample.temperature}</td><td>{sample.pressure}</td><td>{sample.conditionNote}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {result.samples.map((sample) => <p key={sample.id} className="mono inv-hash">{sample.name} SHA-256 {sample.sha256}</p>)}
            <p className="dim small">Both actual raw CIF byte strings were hash-verified before parsing and analysis.</p>
          </Reveal>

          <Reveal className="card" delay={120}>
            <header className="card-head"><h3>S · Independent metric contrasts</h3><span className="dim small">no composite score</span></header>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Grossular minus beryl AlO6 metric contrasts</caption>
              <thead><tr><th>Metric</th><th>Role</th><th>Unit</th><th>Beryl</th><th>Grossular</th><th>Grossular − beryl</th><th>Ordering</th><th>Tolerance</th></tr></thead>
              <tbody>{result.metrics.map((metric) => (
                <tr key={metric.id}>
                  <td>{metric.label} ({metric.symbol})</td><td>{metric.role === 'primary' ? 'Primary' : 'Secondary'}</td><td>{metric.unit}</td>
                  <td className="mono">{fmtFixed(metric.berylValue, metric.decimals)}</td>
                  <td className="mono">{fmtFixed(metric.grossularValue, metric.decimals)}</td>
                  <td className="mono">{formatSignedContrast(metric.difference, metric.decimals)}</td>
                  <td>{metric.ordering === 'tie' ? 'Numerical tie' : metric.ordering === 'grossular' ? 'Grossular higher' : 'Beryl higher'}</td>
                  <td className="mono">{metric.tolerance.toExponential(3)}</td>
                </tr>
              ))}</tbody>
            </table></div>
            <p className="dim small inv-note">
              Differences within tolerance are numerical ties. Larger differences are descriptive point-estimate contrasts, not significance tests.
            </p>
          </Reveal>

          <Reveal className="card" delay={160}>
            <header className="card-head"><h3>T · Conclusion</h3><span className="dim small">metric rankings and ties preserved</span></header>
            <div className={`inv-verdict ${result.conclusion === 'mixed-outcome' ? 'insufficient-contrast' : 'consistent'}`}>
              <span className="inv-verdict-label">Classification</span><strong>{CONCLUSION_LABELS[result.conclusion]}</strong><p>{result.interpretation}</p>
            </div>
            <p className="inv-emphasis">No composite score is formed. Radial, quadratic and angular descriptions remain separate.</p>
          </Reveal>

          <Reveal delay={200}><div className="inv-sample-grid">
            {result.samples.map((sample) => <ObservationCard sample={sample} key={sample.id} />)}
          </div></Reveal>

          <Reveal className="card" delay={240}>
            <header className="card-head"><h3>U · Method, invariance and limitations</h3><span className="dim small">existing metric definitions unchanged</span></header>
            <ul className="inv-method">
              <li>The existing coordination-shell engine uses the existing Al–O bond criterion; cutoff {fmtFixed(result.alOCutoff, 4)} Å, minimum accepted distance 0.4 Å.</li>
              <li>Each shell requires six O ligands, a unique octahedral topology, an enclosed central cation and positive non-degenerate volume.</li>
              <li>Three trans pairs come from topology, never angle proximity. The remaining twelve cis angles define σ² about 90°.</li>
              <li>Δ = (100/6) Σ |lᵢ − l̄| / l̄; λ = (1/6) Σ (lᵢ/l₀)² with l₀ = ∛(3V/4); σ² = Σ(θᵢ − 90°)²/11.</li>
              {BERYL_GROSSULAR_ALO6_METRICS.map((metric) => <li key={metric.id}>{metric.label} reproducibility tolerance: {metric.tolerance.toExponential(3)} {metric.unit}.</li>)}
              <li>Production and independent 1×1×1 versus 2×2×2 identities and quantities are checked against frozen numerical tolerances.</li>
              <li>Independent verification status: the standalone CIF parser, symmetry expansion, topology and metric implementation is compared by <span className="mono">npm run verify:p1.34a</span>; discrepancies must be zero.</li>
              <li>Maximum absolute 1×1×1 versus 2×2×2 production differences: {Object.entries(result.periodicInvariance.maximumAbsoluteDifferences).map(([key, value]) => `${key} ${value.toExponential(3)}`).join('; ')}. The contrast* entries compare the signed grossular-minus-beryl contrast between supercells.</li>
              <li>Overall classification: all ties → numerical tie; opposing non-tie directions → mixed outcome; otherwise a same-direction non-tie → descriptive contrast.</li>
              <li>Values are calculated at full precision; rounding is display-only. Numerical tolerances are not scientific uncertainties.</li>
            </ul>
            <h4 className="inv-subhead">Periodic reproducibility tolerances</h4>
            <div className="table-scroll"><table className="data-table inv-table">
              <caption className="sr-only">Frozen periodic invariance tolerances</caption>
              <thead><tr><th>Quantity</th><th>Tolerance</th></tr></thead>
              <tbody>{Object.entries(BERYL_GROSSULAR_ALO6_PERIODIC_TOLERANCES).map(([key, value]) => (
                <tr key={key}><td className="mono">{key}</td><td className="mono">{value.toExponential(3)}</td></tr>
              ))}</tbody>
            </table></div>
            <h4 className="inv-subhead">Limitations</h4>
            <ul className="inv-method">{result.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
          </Reveal>
        </>
      )}
    </section>
  )
}

export function BerylGrossularAlo6Investigation() {
  const minerals = useStore((state) => state.minerals)
  const [result, setResult] = useState<BerylGrossularAlo6Result | null>(null)
  useEffect(() => {
    let active = true
    setResult(null)
    const records = minerals.filter((record) => BERYL_GROSSULAR_ALO6_REGISTRATION.some((source) => source.id === record.id))
    evaluateBerylGrossularAlo6Contrast(records).then((value) => { if (active) setResult(value) })
    return () => { active = false }
  }, [minerals])
  if (result) return <BerylGrossularAlo6ResultView result={result} />
  return (
    <section aria-labelledby="beryl-grossular-alo6-title">
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 7</span>
        <h2 id="beryl-grossular-alo6-title">Beryl–grossular AlO6 point-estimate contrast</h2>
        <p className="dim">P1.34a · verifying both frozen CIFs and octahedral observations…</p>
      </header>
    </section>
  )
}
