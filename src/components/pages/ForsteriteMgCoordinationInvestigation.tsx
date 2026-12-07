import { useMemo } from 'react'
import { useStore } from '../../state/store'
import { fmtFixed } from '../../lib/format'
import { DISTORTION_NOTE } from '../../lib/polyhedral'
import {
  MG_COORDINATION_QUESTION,
  evaluateForsteriteMgCoordination,
  type ForsteriteMgCoordinationResult,
  type MgCoordinationSite,
  type MgQuantityComparison,
} from '../../lib/forsteriteMgCoordination'
import type { MgMetricComparison } from '../../lib/forsteriteMgDistortion'
import type { MineralRecord } from '../../types/mineral'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALCULATED = {
  kind: 'calculated' as const,
  source: 'This app · P1.19 engine · P1.23 comparison',
}

type EvaluableResult = Extract<ForsteriteMgCoordinationResult, { status: 'evaluable' }>

function unitLabel(unit: string): string {
  return unit === '' ? 'dimensionless' : unit
}

function signed(value: number, decimals: number): string {
  const text = fmtFixed(value, decimals)
  return value > 0 ? `+${text}` : text
}

function quantityRow(comparison: MgQuantityComparison) {
  return (
    <tr key={comparison.id}>
      <td>{comparison.label}</td>
      <td>{unitLabel(comparison.unit)}</td>
      <td className="mono">{fmtFixed(comparison.mg1, comparison.decimals)}</td>
      <td className="mono">{fmtFixed(comparison.mg2, comparison.decimals)}</td>
      <td className="mono">{signed(comparison.difference, comparison.decimals)}</td>
    </tr>
  )
}

function distortionRow(comparison: MgMetricComparison) {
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

function bondRows(site: MgCoordinationSite) {
  return site.bonds.map((bond, index) => (
    <tr key={`${site.label}-${index}`}>
      <td className="mono">{site.label}</td>
      <td className="mono">{index + 1}</td>
      <td className="mono">{bond.ligandSite}</td>
      <td className="mono">{fmtFixed(bond.length, 4)}</td>
    </tr>
  ))
}

function angleRow(site: MgCoordinationSite) {
  return (
    <tr key={site.label}>
      <td className="mono">{site.label}</td>
      <td className="mono">{site.angleCount}</td>
      <td className="mono">{fmtFixed(site.angleMin, 2)}</td>
      <td className="mono">{fmtFixed(site.angleMax, 2)}</td>
      <td className="mono">{fmtFixed(site.angleSpan, 2)}</td>
    </tr>
  )
}

function EvaluableCards({ record, result }: { record: MineralRecord; result: EvaluableResult }) {
  const [first, ...rest] = result.interpretation
  const guard = rest.pop() ?? ''
  return (
    <>
      <Reveal className="card" delay={100}>
        <header className="card-head">
          <h3>O · Coordination and bond-length statistics</h3>
          <ProvenanceBadge provenance={record.structure.provenance} compact />
        </header>
        <p>
          Both Mg sites carry {result.mg1.coordination} oxygen ligands and{' '}
          {result.mg1.angleCount} cis O–Mg–O angles. Distances and angles below are computed from
          the deposited coordinates in a 1×1×1 cell with one boundary shell.
        </p>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Mg1 (×{result.mg1.multiplicity})</th>
                <th>Mg2 (×{result.mg2.multiplicity})</th>
                <th>Mg2 − Mg1</th>
              </tr>
            </thead>
            <tbody>{result.comparisons.map(quantityRow)}</tbody>
          </table>
        </div>

        <h4 className="inv-subhead">Individual Mg–O bonds, ascending by length</h4>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Site</th>
                <th>Order</th>
                <th>Ligand O site</th>
                <th>Mg–O (Å)</th>
              </tr>
            </thead>
            <tbody>{[result.mg1, result.mg2].flatMap(bondRows)}</tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          Ordering is ascending bond length; equal-length symmetry copies are ordered by ligand
          site label. The sequence is independent of the atom order in the source file. Repeated
          oxygen labels are symmetry-equivalent copies of the same crystallographic site. Range is
          the longest minus the shortest bond.
        </p>
      </Reveal>

      <Reveal className="card" delay={140}>
        <header className="card-head">
          <h3>P · Octahedral angle geometry</h3>
          <ProvenanceBadge provenance={CALCULATED} compact />
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Site</th>
                <th>cis angles</th>
                <th>Shortest (°)</th>
                <th>Longest (°)</th>
                <th>Span (°)</th>
              </tr>
            </thead>
            <tbody>{[result.mg1, result.mg2].map(angleRow)}</tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          Angles use the established P1.19 convention: the twelve cis O–Mg–O angles, with the
          three trans pairs taken from the ligand topology rather than angle proximity. The angle
          variance σ² over the same twelve angles is reported in Investigation 2 and is not
          recomputed here. Span is the longest minus the shortest counted angle.
        </p>
      </Reveal>

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>Q · Relation to the Investigation 2 distortion metrics</h3>
          <span className="dim small">values repeated from Investigation 2 · same engine</span>
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Metric</th>
                <th>Unit</th>
                <th>Mg1</th>
                <th>Mg2</th>
                <th>Mg2 − Mg1</th>
                <th>Larger value at</th>
              </tr>
            </thead>
            <tbody>{result.distortionComparisons.map(distortionRow)}</tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          Baur Δ, quadratic elongation λ and angle variance σ² are reproduced from Investigation
          2 without recalculation or redefinition. The three metrics give different rankings, which
          the coordination geometry below is used to describe.
        </p>
      </Reveal>

      <Reveal className="card" delay={220}>
        <header className="card-head">
          <h3>R · Interpretation</h3>
          <span className="dim small">descriptive · not a significance claim</span>
        </header>
        <p>{first}</p>
        {rest.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        <p className="inv-emphasis">{guard}</p>
        <p className="dim small inv-note">
          No uncertainty is inferred or propagated. The deposited CIF carries no coordinate
          e.s.d.s and no refinement covariance information, so all quantities are point estimates.
          No significance test, confidence interval or causal attribution is made.
        </p>
      </Reveal>

      <Reveal className="card" delay={260}>
        <header className="card-head">
          <h3>S · Methodology and data provenance</h3>
          <span className="dim small">read-only · existing engines unchanged</span>
        </header>
        <ul className="inv-method">
          <li>
            Structure: Smyth &amp; Hazen (1973), synthetic forsterite at 25 °C, space group{' '}
            {record.structure.spaceGroupName}
            {record.structure.spaceGroupNumber
              ? ` (#${record.structure.spaceGroupNumber})`
              : ''}
            , Z = {record.structure.z}, COD 9000319 / AMCSD 0000328.
          </li>
          <li>
            Both Mg sites come from this one record. Imported records, other forsterite
            determinations and other minerals are excluded.
          </li>
          <li>
            Bond lengths and ligand lists come from the existing coordination-shell builder; the
            octahedral angles come from the P1.19 polyhedral engine. Neither is modified, and no new
            distortion metric is defined.
          </li>
          <li>
            Bond criterion: {result.bondCriterion}. Supercell: {result.supercell}.
          </li>
          <li>
            A site is evaluated only when it is a supported CN 6 octahedron with six oxygen
            ligands; otherwise the whole comparison is reported as not evaluable and no partial
            values are shown.
          </li>
          <li>
            No mean or range is interpreted as a distortion measure. No composite score, universal
            ranking or cross-mineral comparison is produced.
          </li>
          <li>
            Coordinate uncertainties are unavailable, so no e.s.d. propagation or uncertainty
            inference is performed.
          </li>
          <li>
            The result concerns this synthetic end-member structure at 25 °C and is not generalised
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

export function ForsteriteMgCoordinationInvestigation() {
  const minerals = useStore((s) => s.minerals)
  const record = useMemo(
    () => minerals.find((mineral) => mineral.id === 'forsterite') ?? null,
    [minerals],
  )
  const result = useMemo(
    () => (record ? evaluateForsteriteMgCoordination(record.structure) : null),
    [record],
  )

  return (
    <>
      <header className="inv-investigation-head">
        <span className="chip mono">Investigation 3</span>
        <h2>Mg–O coordination in forsterite</h2>
        <p className="dim">
          Local bond-length and octahedral-angle comparison of the two inequivalent Mg sites in one
          bundled forsterite structure, read against the Investigation 2 distortion metrics.
        </p>
      </header>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>N · Scientific question and scope</h3>
          <span className="chip mono">single structure · two sites</span>
        </header>
        <blockquote className="inv-question">{MG_COORDINATION_QUESTION}</blockquote>
        <p>
          <strong>Scope.</strong> The comparison covers the bundled Smyth &amp; Hazen (1973)
          forsterite determination (COD 9000319) only, and only its two crystallographic Mg
          positions. It reports the number of oxygen ligands, the individual Mg–O distances, the
          mean, minimum, maximum and range, and the existing octahedral angle information. It adds
          no distortion metric and changes neither P1.19 nor Investigation 2.
        </p>
        <p className="dim small inv-note">
          This is a descriptive comparison within one structure. No statistical significance test,
          uncertainty propagation or cross-mineral inference is performed, and no composite score
          is formed.
        </p>
        {!record && (
          <p className="inv-warning">
            The bundled forsterite record is unavailable, so this comparison is not evaluable and no
            bond-length values are shown.
          </p>
        )}
        {record && result?.status === 'not-evaluable' && (
          <p className="inv-warning">
            {result.conclusion} No bond-length or angle value is shown, because a required site
            could not be analysed.
          </p>
        )}
      </Reveal>

      {record && result?.status === 'evaluable' && (
        <EvaluableCards record={record} result={result} />
      )}
    </>
  )
}