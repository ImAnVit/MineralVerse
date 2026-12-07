import { useMemo } from 'react'
import { useStore } from '../../state/store'
import { fmtFixed } from '../../lib/format'
import { DISTORTION_NOTE } from '../../lib/polyhedral'
import {
  MG_DISTORTION_QUESTION,
  evaluateForsteriteMgDistortion,
  type ForsteriteMgDistortionResult,
  type MgMetricComparison,
  type MgSiteObservation,
} from '../../lib/forsteriteMgDistortion'
import type { MineralRecord } from '../../types/mineral'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = {
  kind: 'calculated' as const,
  source: 'This app · P1.19 polyhedral engine',
}

type EvaluableResult = Extract<ForsteriteMgDistortionResult, { status: 'evaluable' }>

function unitLabel(unit: string): string {
  return unit === '' ? 'dimensionless' : unit
}

function signed(value: number, decimals: number): string {
  const text = fmtFixed(value, decimals)
  return value > 0 ? `+${text}` : text
}

function pairText(comparison: MgMetricComparison): string {
  const more = Math.max(comparison.mg1, comparison.mg2)
  const less = Math.min(comparison.mg1, comparison.mg2)
  return (
    `${fmtFixed(more, comparison.decimals)} ${unitLabel(comparison.unit)} versus ` +
    `${fmtFixed(less, comparison.decimals)} ${unitLabel(comparison.unit)}`
  )
}

function siteRow(site: MgSiteObservation) {
  return (
    <tr key={site.label}>
      <td className="mono">{site.label}</td>
      <td>{site.element}</td>
      <td className="mono">{site.multiplicity}</td>
      <td className="mono">
        {site.ligands.map((ligand) => `${ligand.count} × ${ligand.element}`).join(' + ')}
      </td>
      <td className="mono">{site.coordination}</td>
      <td>Octahedral</td>
      <td className="mono">{site.angleCount}</td>
      <td className="mono">{fmtFixed(site.meanBondLength, 4)}</td>
    </tr>
  )
}

function comparisonRow(comparison: MgMetricComparison) {
  return (
    <tr key={comparison.id}>
      <td>{comparison.label}</td>
      <td>{unitLabel(comparison.unit)}</td>
      <td className="mono">{fmtFixed(comparison.mg1, comparison.decimals)}</td>
      <td className="mono">{fmtFixed(comparison.mg2, comparison.decimals)}</td>
      <td className="mono">{signed(comparison.difference, comparison.decimals)}</td>
      <td className="mono">{comparison.moreDistorted}</td>
    </tr>
  )
}

function EvaluableCards({ record, result }: { record: MineralRecord; result: EvaluableResult }) {
  const [delta, lambda, sigma2] = result.comparisons
  return (
    <>
      <Reveal className="card" delay={100}>
        <header className="card-head">
          <h3>I · Compared sites and coordination geometry</h3>
          <ProvenanceBadge provenance={record.structure.provenance} compact />
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Site</th>
                <th>Element</th>
                <th>Multiplicity</th>
                <th>Ligands</th>
                <th>CN</th>
                <th>Polyhedron</th>
                <th>cis angles</th>
                <th>⟨Mg–O⟩ (Å)</th>
              </tr>
            </thead>
            <tbody>{[result.mg1, result.mg2].map(siteRow)}</tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          Both are fourfold crystallographic Mg sites in space group Pbnm (#62), each coordinated
          by six oxygen atoms found by the app's covalent-radius distance criterion. The twelve
          counted angles are the cis O–Mg–O angles; the three trans pairs are excluded using the
          ligand topology, not angle proximity.
        </p>
      </Reveal>

      <Reveal className="card" delay={140}>
        <header className="card-head">
          <h3>J · Side-by-side distortion metrics</h3>
          <ProvenanceBadge provenance={CALCULATED} compact />
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Unit</th>
                <th>Mg1 (×4)</th>
                <th>Mg2 (×4)</th>
                <th>Mg2 − Mg1</th>
                <th>More distorted</th>
              </tr>
            </thead>
            <tbody>{result.comparisons.map(comparisonRow)}</tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          Values are computed from the deposited coordinates by the bundled P1.19 engine and
          formatted only for display; the differences and directions use the unrounded outputs, so
          the three metrics are compared at full precision.
        </p>
      </Reveal>

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>K · Direction of difference</h3>
          <span className="dim small">larger value = more distorted, for all three definitions</span>
        </header>
        <div className={`inv-verdict ${result.unanimous ? 'consistent' : 'disagreement'}`}>
          <span className="inv-verdict-label">Result</span>
          <strong>{result.unanimous ? 'Unanimous ranking' : 'No unanimous ranking'}</strong>
          <p>{result.conclusion}</p>
        </div>
        <ul className="inv-method">
          {result.comparisons.map((comparison) => (
            <li key={comparison.id}>
              <strong>{comparison.label}</strong> — Mg1{' '}
              {fmtFixed(comparison.mg1, comparison.decimals)} {unitLabel(comparison.unit)}, Mg2{' '}
              {fmtFixed(comparison.mg2, comparison.decimals)} {unitLabel(comparison.unit)}: greater
              for {comparison.moreDistorted} (Mg2 − Mg1 ={' '}
              {signed(comparison.difference, comparison.decimals)} {unitLabel(comparison.unit)}).
            </li>
          ))}
        </ul>
        <p className="dim small">
          {delta.label} ranks {delta.moreDistorted} higher, while {lambda.label} and {sigma2.label}{' '}
          rank {lambda.moreDistorted} and {sigma2.moreDistorted} higher. Because the metrics
          disagree, neither site is identified as more distorted overall.
        </p>
      </Reveal>

      <Reveal className="card" delay={220}>
        <header className="card-head">
          <h3>L · Interpretation</h3>
          <span className="dim small">descriptive · not a significance claim</span>
        </header>
        <p>
          <strong>The metrics do not measure the same property.</strong> Δ summarises the six Mg–O
          bond lengths as a mean-normalised spread. λ also uses the six bond lengths, but squares
          their ratios to the centre-to-vertex distance of a regular octahedron with the same volume
          as the observed shell. σ² uses no bond lengths at all: it is the variance of the twelve
          cis O–Mg–O angles about 90°.
        </p>
        <p>
          {delta.label} is larger at {delta.moreDistorted} ({pairText(delta)}), so the bond-length
          spread is greater there under that definition. {lambda.label} is larger at{' '}
          {lambda.moreDistorted} ({pairText(lambda)}) and {sigma2.label} is larger at{' '}
          {sigma2.moreDistorted} ({pairText(sigma2)}). The λ values are nearly equal — they differ
          by {fmtFixed(Math.abs(lambda.difference), 5)} — so this direction is not claimed to be
          significant. Because Δ is normalised against each shell's own mean bond length while λ is
          referenced to a volume-derived regular octahedron, the two radial metrics can order the
          sites differently; the angular metric is independent of that radial choice.
        </p>
        <p className="inv-emphasis">
          No site is more distorted in an unqualified sense. The answer depends on which geometric
          property is called “distortion”. The metrics are reported side by side, not combined, and
          none of the three is claimed to be universally superior.
        </p>
        <p className="dim small inv-note">
          No uncertainty is inferred. The deposited CIF carries no coordinate e.s.d.s, no
          covariance information is available, and none is propagated to Δ, λ or σ². The values are
          point estimates; no significance test or confidence statement is made.
        </p>
      </Reveal>

      <Reveal className="card" delay={260}>
        <header className="card-head">
          <h3>M · Methodology and data provenance</h3>
          <span className="dim small">read-only · existing engine unchanged</span>
        </header>
        <ul className="inv-method">
          <li>
            Structure: Smyth &amp; Hazen (1973), synthetic forsterite at 25 °C, space group{' '}
            {record.structure.spaceGroupName}
            {record.structure.spaceGroupNumber ? ` (#${record.structure.spaceGroupNumber})` : ''},
            Z = {record.structure.z}, COD 9000319 / AMCSD 0000328.
          </li>
          <li>
            Both Mg sites come from this one record. Imported records, other forsterite
            determinations and other minerals are excluded.
          </li>
          <li>
            The P1.19 polyhedral engine is reused without modification: this investigation adds a
            comparison of its outputs, not new geometry, coordination rules or metric definitions.
          </li>
          <li>
            Bond criterion: {result.bondCriterion}. Supercell: {result.supercell}.
          </li>
          <li>
            Δ, λ and σ² are reported separately for each site. No weighting, no composite score and
            no cross-mineral ranking are produced.
          </li>
          <li>
            Coordinate uncertainties are unavailable, so no e.s.d. propagation or uncertainty
            inference is performed; the displayed values are point estimates.
          </li>
          <li>
            The result concerns this synthetic end-member structure at 25 °C. It is not generalised
            to other forsterite samples, olivines or minerals.
          </li>
        </ul>
        <p className="dim small">
          <ProvenanceBadge provenance={CALCULATED} compact /> {DISTORTION_NOTE}
        </p>
        <h4 className="inv-subhead">Reference</h4>
        <ol className="inv-refs">
          <li>
            Smyth, J. R., &amp; Hazen, R. M. (1973). The crystal structures of forsterite and
            hortonolite at several temperatures up to 900 °C. American Mineralogist, 58, 588–593.
          </li>
        </ol>
      </Reveal>
    </>
  )
}

export function ForsteriteMgDistortionInvestigation() {
  const minerals = useStore((s) => s.minerals)
  const record = useMemo(
    () => minerals.find((mineral) => mineral.id === 'forsterite') ?? null,
    [minerals],
  )
  const result = useMemo(
    () => (record ? evaluateForsteriteMgDistortion(record.structure) : null),
    [record],
  )

  return (
    <>
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 2</span>
        <h2>Mg-site distortion in forsterite</h2>
        <p className="dim">
          Three standard distortion definitions applied to the two inequivalent MgO6 octahedra of
          one bundled forsterite structure.
        </p>
      </header>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>H · Scientific question and scope</h3>
          <span className="chip mono">single structure · two sites</span>
        </header>
        <blockquote className="inv-question">{MG_DISTORTION_QUESTION}</blockquote>
        <p>
          <strong>Scope.</strong> The comparison covers the bundled Smyth &amp; Hazen (1973)
          forsterite determination (COD 9000319) only, and only its two crystallographic Mg
          positions, <span className="mono">Mg1</span> and <span className="mono">Mg2</span>. The
          three metrics are Baur distortion Δ, quadratic elongation λ and angle variance σ², with
          the P1.19 definitions unchanged.
        </p>
        <p className="dim small inv-note">
          This is a descriptive comparison within one structure. No statistical significance test,
          uncertainty propagation or cross-mineral inference is performed, and the three metrics are
          never averaged, weighted or combined into a composite score.
        </p>
        {!record && (
          <p className="inv-warning">
            The bundled forsterite record is unavailable, so this comparison is not evaluable and no
            ranking is reported.
          </p>
        )}
        {record && result?.status === 'not-evaluable' && (
          <p className="inv-warning">
            {result.conclusion} No metric value is shown, because a required site could not be
            analysed.
          </p>
        )}
      </Reveal>

      {record && result?.status === 'evaluable' && (
        <EvaluableCards record={record} result={result} />
      )}
    </>
  )
}