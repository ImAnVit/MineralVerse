import { useEffect, useState } from 'react'
import { fmtFixed } from '../../lib/format'
import { DISTORTION_NOTE } from '../../lib/polyhedral'
import {
  BERYL_BE_SI_LIMITATIONS,
  BERYL_BE_SI_QUESTION,
  BERYL_BE_SI_REGISTRATION,
  evaluateBerylBeSiDistortion,
  type BerylBeSiDistortionResult,
  type BerylTetrahedronSample,
} from '../../lib/berylBeSiDistortion'
import { useStore } from '../../state/store'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = {
  kind: 'calculated' as const,
  source: 'This app · P1.29 registered analysis',
}

function formatDifference(value: number): string {
  if (value === 0) return '0'
  return value < 1e-4 ? value.toExponential(3) : fmtFixed(value, 12)
}

function periodicSummary(result: Extract<BerylBeSiDistortionResult, { status: 'evaluable' }>): string {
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
  const differences = Object.entries(result.periodicInvariance.maximumAbsoluteDifferences)
    .map(([key, value]) => `${labels[key]} ${formatDifference(value)}`)
    .join('; ')
  return 'Every checked identity and quantity agrees within the frozen reproducibility tolerances ' +
    'between 1×1×1 and 2×2×2. Maximum absolute differences: ' +
    `${differences}. These tolerances are not scientific uncertainties.`
}

function ObservationCard({ sample }: { sample: BerylTetrahedronSample }) {
  return (
    <Reveal className="card inv-sample" delay={180}>
      <header className="card-head">
        <h3>{sample.polyhedron} · {sample.siteLabel}</h3>
        <span className="inv-tag mono">CN {sample.coordination}</span>
      </header>
      <p className="dim small">
        {sample.element} multiplicity {sample.multiplicity}; oxygen sites{' '}
        {sample.oxygenSiteIndices.map((site) => site).join(', ')}. Site multiplicity is context,
        not an independent sample count.
      </p>
      <h4 className="inv-subhead">Four {sample.element}–O bond lengths</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">{sample.element}–O bonds for {sample.polyhedron}</caption>
          <thead>
            <tr><th>Bond</th><th>O site</th><th>Label</th><th>Length (Å)</th><th>Si-bridging</th></tr>
          </thead>
          <tbody>
            {sample.bonds.map((bond, index) => (
              <tr key={`${bond.ligandSiteIndex}-${index}`}>
                <td className="mono">{index + 1}</td>
                <td className="mono">{bond.ligandSiteIndex}</td>
                <td className="mono">{bond.label}</td>
                <td className="mono">{fmtFixed(bond.length, 9)}</td>
                <td>{bond.bridging === null ? 'Not classified' : bond.bridging ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dim small">
        Bond-length statistics (Å): mean {fmtFixed(sample.bondStatistics.mean, 9)};
        min {fmtFixed(sample.bondStatistics.min, 9)}; max {fmtFixed(sample.bondStatistics.max, 9)};
        range {fmtFixed(sample.bondStatistics.range, 9)}.
      </p>
      <h4 className="inv-subhead">Six O–{sample.element}–O angles</h4>
      <div className="table-scroll">
        <table className="data-table inv-table">
          <caption className="sr-only">O–{sample.element}–O angles for {sample.polyhedron}</caption>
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

export function BerylBeSiDistortionResultView({ result }: { result: BerylBeSiDistortionResult }) {
  return (
    <section aria-labelledby="beryl-be-si-title">
      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 5</span>
          <h2 id="beryl-be-si-title">Beryl BeO4 versus SiO4 distortion</h2>
          <p className="dim">P1.29 · one bundled determination · two crystallographic tetrahedra</p>
        </header>
        <div className="inv-question">
          <span className="inv-tag">Research question</span>
          <p>{BERYL_BE_SI_QUESTION}</p>
        </div>
        <div className="inv-rule-grid">
          <div><span>Observation unit</span><strong>Two crystallographic tetrahedra</strong></div>
          <div><span>Primary variables</span><strong>Δ, λ and σ² evaluated independently</strong></div>
          <div><span>Validation</span><strong>Frozen hash, one Be + one Si, four O and six angles each</strong></div>
          <div><span>Inference boundary</span><strong>No composite score; disagreement is a result</strong></div>
        </div>
      </Reveal>

      {result.status === 'not-evaluable' ? (
        <Reveal className="card">
          <div className="inv-verdict not-evaluable">
            <span className="inv-verdict-label">Overall result</span>
            <strong>Not evaluable</strong>
            <p>{result.interpretation}</p>
          </div>
        </Reveal>
      ) : (
        <>
          <Reveal className="card" delay={80}>
            <header className="card-head">
              <h3>R · Fixed sample and provenance</h3>
              <ProvenanceBadge
                provenance={{ kind: 'experimental', source: 'COD 9001018 · AMCSD 0001040' }}
                compact
              />
            </header>
            <p><strong>Beryl · Be3Al2Si6O18</strong></p>
            <p className="mono small">COD {result.registration.codId} · AMCSD {result.registration.amcsdId}</p>
            <p className="mono inv-hash">SHA-256 {result.registration.sha256}</p>
            <p className="dim small">
              Hazen, Au &amp; Finger (1986), American Mineralogist 71, 977–984. Bundled file:{' '}
              {result.registration.fileName}. The actual raw CIF hash was verified before analysis.
              The CIF reports P = 100 kPa and no machine-readable temperature.
            </p>
          </Reveal>

          <Reveal className="card" delay={120}>
            <header className="card-head">
              <h3>S · Independent metric comparison</h3>
              <ProvenanceBadge provenance={CALCULATED} compact />
            </header>
            <div className="table-scroll">
              <table className="data-table inv-table">
                <caption className="sr-only">Independent BeO4 and SiO4 distortion metrics</caption>
                <thead>
                  <tr><th>Metric</th><th>Dimension</th><th>Unit</th><th>BeO4</th><th>SiO4</th><th>Be − Si</th><th>Higher value</th></tr>
                </thead>
                <tbody>
                  {result.metrics.map((metric) => (
                    <tr key={metric.id}>
                      <td>{metric.label} ({metric.symbol})</td>
                      <td>{metric.dimension}</td>
                      <td>{metric.unit}</td>
                      <td className="mono">{fmtFixed(metric.beValue, metric.decimals)}</td>
                      <td className="mono">{fmtFixed(metric.siValue, metric.decimals)}</td>
                      <td className="mono">{fmtFixed(metric.differenceBeMinusSi, metric.decimals)}</td>
                      <td>{metric.moreDistorted === 'equal' ? 'Equal' : metric.moreDistorted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="dim small inv-note">{DISTORTION_NOTE}</p>
            <ul className="inv-method">
              <li><strong>Baur Δ compares radial bond-length distortion.</strong> It measures dispersion relative to the mean bond length.</li>
              <li><strong>Quadratic elongation λ compares quadratic elongation.</strong> It uses the same-volume regular-tetrahedron reference distance.</li>
              <li><strong>Angle variance σ² compares angular distortion.</strong> It uses all six O–cation–O angles.</li>
            </ul>
          </Reveal>

          <Reveal className="card" delay={160}>
            <header className="card-head">
              <h3>T · Interpretation</h3>
              <span className="dim small">no metric agreement is forced</span>
            </header>
            <div className={`inv-verdict ${result.metricsDisagree ? 'insufficient-contrast' : 'consistent'}`}>
              <span className="inv-verdict-label">Metric comparison</span>
              <strong>{result.metricsDisagree ? 'Metric disagreement' : 'Metric agreement'}</strong>
              <p>{result.interpretation}</p>
            </div>
            <p className="inv-emphasis">No composite score is formed. Each metric is interpreted only within its own geometric dimension.</p>
          </Reveal>

          <Reveal delay={200}>
            <div className="inv-sample-grid">
              {result.samples.map((sample) => <ObservationCard sample={sample} key={sample.element} />)}
            </div>
          </Reveal>

          <Reveal className="card" delay={240}>
            <header className="card-head">
              <h3>U · Method, invariance and limitations</h3>
              <span className="dim small">production engines reused unchanged</span>
            </header>
            <ul className="inv-method">
              <li>The existing coordination-shell engine identifies the four oxygen ligands around each core cation site.</li>
              <li>The existing silicate engine supplies Si-bridging classifications for O1 and O2. No Be-bridging classification is asserted.</li>
              <li>The existing polyhedral engine validates tetrahedral topology, computes ligand volume and evaluates Δ, λ and σ².</li>
              <li>Bond criterion: {result.bondCriterion}. Be–O cutoff {fmtFixed(result.bondCutoffs.beO, 4)} Å; Si–O cutoff {fmtFixed(result.bondCutoffs.siO, 4)} Å.</li>
              <li>{periodicSummary(result)}</li>
              <li>Values are computed at full precision; rounding is display-only. The independent verifier reads the CIF directly and imports no production geometry module.</li>
            </ul>
            <h4 className="inv-subhead">Limitations</h4>
            <ul className="inv-method">
              {BERYL_BE_SI_LIMITATIONS.map((limitation) => <li key={limitation}>{limitation}</li>)}
            </ul>
          </Reveal>
        </>
      )}
    </section>
  )
}

export function BerylBeSiDistortionInvestigation() {
  const minerals = useStore((state) => state.minerals)
  const [result, setResult] = useState<BerylBeSiDistortionResult | null>(null)

  useEffect(() => {
    let active = true
    setResult(null)
    const records = minerals.filter((record) => record.id === BERYL_BE_SI_REGISTRATION.id)
    evaluateBerylBeSiDistortion(records).then((value) => {
      if (active) setResult(value)
    })
    return () => { active = false }
  }, [minerals])

  if (result) return <BerylBeSiDistortionResultView result={result} />
  return (
    <section aria-labelledby="beryl-be-si-title">
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 5</span>
        <h2 id="beryl-be-si-title">Beryl BeO4 versus SiO4 distortion</h2>
        <p className="dim">P1.29 · verifying the frozen CIF and tetrahedral observations…</p>
      </header>
    </section>
  )
}
