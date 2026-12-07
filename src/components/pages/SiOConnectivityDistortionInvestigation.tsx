import { useMemo } from 'react'
import { useStore } from '../../state/store'
import { fmtFixed } from '../../lib/format'
import {
  DISTORTION_NOTE,
} from '../../lib/polyhedral'
import {
  SIO_CONNECTIVITY_HYPOTHESIS,
  SIO_CONNECTIVITY_QUESTION,
  SIO_REGISTERED_SAMPLES,
  evaluateSiOConnectivityDistortion,
  type MetricResult,
  type SiOConnectivityDistortionResult,
  type SiOSample,
} from '../../lib/sioConnectivityDistortion'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = {
  kind: 'calculated' as const,
  source: 'This app · P1.28 registered analysis',
}

const CONDITIONS_NOTES: Record<string, string> = {
  'quartz-alpha':
    'Single-crystal refinement at 1 atm; CIF pressure is 100 kPa. Temperature is not machine-readable.',
  beryl:
    'Single-crystal refinement at 100 kPa. Temperature and specimen origin are unverified; only Uiso is reported.',
  forsterite:
    'Synthetic end-member structure at 25 °C with 0.16 wt% MnO. Pressure is not machine-readable.',
  grossular:
    'Near-end-member specimen at 25 °C; the record formula is idealized and the CIF cell differs from the publication in its last digit.',
}

function statusLabel(status: string): string {
  return status === 'not supported' ? 'Not supported' : status.charAt(0).toUpperCase() + status.slice(1)
}

function statusClass(status: string): string {
  if (status === 'supported') return 'consistent'
  if (status === 'not supported') return 'insufficient-contrast'
  return 'not-evaluable'
}

type EvaluableResult = Extract<SiOConnectivityDistortionResult, { status: 'evaluable' }>

function formatDifference(value: number): string {
  if (value === 0) return '0'
  return value < 1e-4 ? value.toExponential(3) : fmtFixed(value, 12)
}

function metricOrderingSummary(metrics: EvaluableResult['metrics'], samples: EvaluableResult['samples']): string {
  const outcomes = metrics.map((metric) => {
    const separated = metric.separations.filter((separation) => separation.separated)
    const notSeparated = metric.separations.filter((separation) => !separation.separated)
    const pairs = (items: typeof metric.separations) => items.map((item) => `${item.from}→${item.to}`).join(' and ')
    if (notSeparated.length === 0) return `${metric.symbol} strictly separates ${pairs(separated)}`
    const separatedClause = separated.length > 0 ? `strictly separates ${pairs(separated)} but ` : ''
    return `${metric.symbol} ${separatedClause}does not strictly separate ${pairs(notSeparated)}`
  })
  const isolated = samples.filter((sample) => sample.bridgingCount === 0)
  const lambda = isolated.map((sample) => sample.metrics.quadraticElongation!)
  const sigma2 = isolated.map((sample) => sample.metrics.angularVariance)
  return `${outcomes.join('; ')}. Within the two isolated structures, λ ranges from ` +
    `${fmtFixed(Math.min(...lambda), 6)} to ${fmtFixed(Math.max(...lambda), 6)}, and σ² ranges from ` +
    `${fmtFixed(Math.min(...sigma2), 3)} to ${fmtFixed(Math.max(...sigma2), 3)} °².`
}

function periodicInvarianceSummary(invariance: EvaluableResult['periodicInvariance']): string {
  const labels: Record<string, string> = {
    bondLengthAngstrom: 'bond length (Å)',
    angleDegrees: 'angle (°)',
    bondStatisticsAngstrom: 'bond statistics (Å)',
    angleStatisticsDegrees: 'angle statistics (°)',
    baurPercent: 'Δ',
    quadraticElongation: 'λ',
    angleVarianceDegreesSquared: 'angle variance (°²)',
    referenceDistanceAngstrom: 'reference distance (Å)',
  }
  const differences = Object.entries(invariance.maximumAbsoluteDifferences)
    .map(([key, value]) => `${labels[key]} ${formatDifference(value)}`)
    .join('; ')
  return 'All checked quantities agree within the frozen reproducibility tolerances between ' +
    `1×1×1 and 2×2×2 calculations. Maximum absolute differences: ${differences}. ` +
    'These are reproducibility tolerances, not scientific uncertainties.'
}

function metricRow(metric: MetricResult, samples: SiOSample[]) {
  return (
    <tr key={metric.id}>
      <td>{metric.label}</td>
      <td>{metric.unit || 'dimensionless'}</td>
      {samples.map((sample) => (
        <td className="mono" key={sample.id}>
          {fmtFixed(sample.metrics[metric.id]!, metric.decimals)}
        </td>
      ))}
      <td>{statusLabel(metric.status)}</td>
    </tr>
  )
}

function ObservationCard({ sample }: { sample: SiOSample }) {
  return (
    <Reveal className="card inv-sample" delay={180}>
      <header className="card-head">
        <h3>{sample.name} · {sample.siteLabel}</h3>
        <span className="inv-tag mono">{sample.bridgingCount} bridging O</span>
      </header>
      <p className="dim small">
        {sample.spaceGroupName}{sample.spaceGroupNumber ? ` (#${sample.spaceGroupNumber})` : ''};
        Si multiplicity {sample.multiplicity}; CN {sample.coordination}; COD {sample.codId} / AMCSD {sample.amcsdId}.
      </p>
      <h4 className="inv-subhead">Four Si–O bond lengths</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">Si–O bonds for {sample.name}</caption>
          <thead>
            <tr><th>Bond</th><th>O site</th><th>Label</th><th>Length (Å)</th><th>Si-bridging</th></tr>
          </thead>
          <tbody>
            {sample.bonds.map((bond, index) => (
              <tr key={`${bond.ligandSiteIndex}-${index}`}>
                <td className="mono">{index + 1}</td>
                <td className="mono">{bond.ligandSiteIndex}</td>
                <td className="mono">{bond.label}</td>
                <td className="mono">{fmtFixed(bond.length, 6)}</td>
                <td>{bond.bridging ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim small">
        Bond-length statistics (Å): mean {fmtFixed(sample.bondStatistics.mean, 6)};
        min {fmtFixed(sample.bondStatistics.min, 6)}; max {fmtFixed(sample.bondStatistics.max, 6)};
        range {fmtFixed(sample.bondStatistics.range, 6)}.
      </p>
      <h4 className="inv-subhead">Six O–Si–O angles</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">O–Si–O angles for {sample.name}</caption>
          <thead>
            <tr><th>Angle</th><th>Ligand pair</th><th>O labels</th><th>Angle (°)</th></tr>
          </thead>
          <tbody>
            {sample.angles.map((angle, index) => (
              <tr key={`${angle.firstLigand}-${angle.secondLigand}`}>
                <td className="mono">{index + 1}</td>
                <td className="mono">{angle.firstLigand + 1}–{angle.secondLigand + 1}</td>
                <td className="mono">{angle.firstLabel}–{angle.secondLabel}</td>
                <td className="mono">{fmtFixed(angle.degrees, 6)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim small">
        Angle statistics (°): mean {fmtFixed(sample.angleStatistics.mean, 6)};
        min {fmtFixed(sample.angleStatistics.min, 6)}; max {fmtFixed(sample.angleStatistics.max, 6)};
        range {fmtFixed(sample.angleStatistics.range, 6)}.
      </p>
    </Reveal>
  )
}

export function SiOConnectivityDistortionInvestigation() {
  const minerals = useStore((state) => state.minerals)
  const result = useMemo(() => {
    const registered = SIO_REGISTERED_SAMPLES.flatMap((sample) => {
      const record = minerals.find((mineral) => mineral.id === sample.id)
      return record ? [record] : []
    })
    return evaluateSiOConnectivityDistortion(registered)
  }, [minerals])

  return (
    <section aria-labelledby="sio-connectivity-title">
      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 4</span>
          <h2 id="sio-connectivity-title">Si–O connectivity versus tetrahedral distortion</h2>
          <p className="dim">
            P1.28 · registered comparison of four fixed SiO4 structures · n = 4 structures
          </p>
        </header>
        <div className="inv-question">
          <span className="inv-tag">Research question</span>
          <p>{SIO_CONNECTIVITY_QUESTION}</p>
        </div>
        <div className="inv-rule-grid">
          <div><span>Primary variables</span><strong>Bridging category (0, 2, 4), Δ, λ, σ²</strong></div>
          <div><span>Observation unit</span><strong>One crystallographic Si site per mineral</strong></div>
          <div><span>Decision</span><strong>Validation first; λ + σ² supported and Δ not supported</strong></div>
          <div><span>Inference boundary</span><strong>Descriptive only; no composite score</strong></div>
        </div>
        <p className="inv-note">
          <strong>Frozen hypothesis.</strong> {SIO_CONNECTIVITY_HYPOTHESIS} Symmetry-expanded
          copies are not independent observations. Imported records and user-adjustable thresholds
          are excluded.
        </p>
      </Reveal>

      {result.status === 'not-evaluable' ? (
        <Reveal className="card">
          <div className={`inv-verdict ${statusClass(result.overall)}`}>
            <span className="inv-verdict-label">Overall result</span>
            <strong>Not evaluable</strong>
            <p>{result.conclusion}</p>
          </div>
        </Reveal>
      ) : (
        <>
          <Reveal className="card" delay={80}>
            <header className="card-head">
              <h3>N · Fixed sample and provenance</h3>
              <span className="dim small">four bundled records</span>
            </header>
            <div className="inv-sample-grid">
              {result.samples.map((sample) => (
                <article className="inv-sample" key={sample.id}>
                  <h4>{sample.name}</h4>
                  <p className="mono small">COD {sample.codId} · AMCSD {sample.amcsdId}</p>
                  <p className="mono inv-hash">SHA-256 {sample.sha256}</p>
                  <p className="dim small">
                    {sample.spaceGroupName}{sample.spaceGroupNumber ? ` (#${sample.spaceGroupNumber})` : ''};
                    multiplicity {sample.multiplicity}; {sample.conditions ?? 'conditions not machine-readable'}.
                  </p>
                  <p className="dim small">{CONDITIONS_NOTES[sample.id]}</p>
                </article>
              ))}
            </div>
            <p className="dim small inv-note">
              Exactly one crystallographic Si site per mineral is analysed. Site multiplicity is
              context, not sample size.
            </p>
          </Reveal>

          <Reveal className="card" delay={120}>
            <header className="card-head">
              <h3>O · Independent distortion metrics</h3>
              <ProvenanceBadge provenance={CALCULATED} compact />
            </header>
            <div className="table-scroll">
              <table className="data-table inv-table">
                <caption className="sr-only">Distortion metrics and registered outcomes</caption>
                <thead>
                  <tr>
                    <th>Metric</th><th>Unit</th>
                    {result.samples.map((sample) => <th key={sample.id}>{sample.name}<br /><span className="dim small">{sample.bridgingCount} bridging</span></th>)}
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>{result.metrics.map((metric) => metricRow(metric, result.samples))}</tbody>
              </table>
            </div>
            <p className="dim small inv-note">{DISTORTION_NOTE}</p>
            <ul className="inv-method">
              {result.metrics.map((metric) => (
                <li key={metric.id}>
                  <strong>{metric.label}: {statusLabel(metric.status)}.</strong>{' '}
                  {metric.separations.map((separation) =>
                    `${separation.from} → ${separation.to} bridging: ${separation.separated ? 'strictly separated' : 'not strictly separated'}`,
                  ).join('; ')}. A category separates only when every value in the more-bridged
                  category is strictly lower than every value in the next less-bridged category.
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal className="card" delay={160}>
            <header className="card-head">
              <h3>P · Registered decision</h3>
              <span className="dim small">no metric agreement is forced</span>
            </header>
            <div className={`inv-verdict ${statusClass(result.overall)}`}>
              <span className="inv-verdict-label">Overall result</span>
              <strong>{statusLabel(result.overall)}</strong>
              <p>{result.conclusion}</p>
            </div>
            <p>
              The overall decision is applied in this order: any validation failure → Not evaluable;
              λ and σ² supported while Δ is not supported → Supported; every other valid outcome →
              Not supported. No composite score is formed.
            </p>
            <p className="inv-emphasis">
              {metricOrderingSummary(result.metrics, result.samples)}
            </p>
          </Reveal>

          <Reveal delay={200}>
            <div className="inv-sample-grid">
              {result.samples.map((sample) => <ObservationCard sample={sample} key={sample.id} />)}
            </div>
          </Reveal>

          <Reveal className="card" delay={240}>
            <header className="card-head">
              <h3>Q · Method, invariance and limitations</h3>
              <span className="dim small">production engines reused unchanged</span>
            </header>
            <ul className="inv-method">
              <li>
                The existing silicate engine identifies the four O ligands and classifies bridging per
                crystallographic O site using its maximum Si-neighbour count over periodic copies.
                Boundary copies are not independent observations.
              </li>
              <li>
                The existing coordination-shell and P1.19 polyhedral engines provide ligand vectors,
                tetrahedral volume and metrics. Six angles are all ligand pairs around each Si site.
              </li>
              <li>Bond criterion: {result.bondCriterion}. The Si–O cutoff is {fmtFixed(result.bondCutoffAngstrom, 4)} Å.</li>
              <li>{periodicInvarianceSummary(result.periodicInvariance)}</li>
              <li>
                Values are computed from the deposited fractional coordinates at full precision;
                rounding is display-only. No uncertainty propagation, significance test, correlation,
                regression or causal inference is performed.
              </li>
            </ul>
            <h4 className="inv-subhead">Limitations</h4>
            <ul className="inv-method">
              <li>Only four structures are included; no claim is made about silicates outside this frozen sample.</li>
              <li>There are two structures in the isolated-tetrahedron category; their spread is not estimated population variability.</li>
              <li>Connectivity is confounded with framework topology, counter-cation chemistry and site symmetry.</li>
              <li>Coordinate e.s.d.s and coordinate covariance are unavailable, so metric uncertainties cannot be propagated.</li>
              <li>The result is descriptive, not causal, and does not establish a universal connectivity–distortion law.</li>
            </ul>
          </Reveal>
        </>
      )}
    </section>
  )
}
