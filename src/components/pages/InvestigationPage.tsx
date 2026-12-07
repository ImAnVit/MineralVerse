import { useMemo } from 'react'
import { useStore } from '../../state/store'
import type { MineralRecord } from '../../types/mineral'
import { fmtFixed } from '../../lib/format'
import {
  BRIDGING_VERDICT_THRESHOLD,
  evaluateBridgingContrast,
  silicateTetrahedra,
  type SilicateResult,
  type SilicateTetrahedron,
} from '../../lib/silicate'
import { Formula } from '../ui/primitives'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'
import { ForsteriteMgDistortionInvestigation } from './ForsteriteMgDistortionInvestigation'
import { ForsteriteMgCoordinationInvestigation } from './ForsteriteMgCoordinationInvestigation'
import { SiOConnectivityDistortionInvestigation } from './SiOConnectivityDistortionInvestigation'
import { BerylBeSiDistortionInvestigation } from './BerylBeSiDistortionInvestigation'
import { ForsteriteMgReplicationInvestigation } from './ForsteriteMgReplicationInvestigation'
import { BerylGrossularAlo6Investigation } from './BerylGrossularAlo6Investigation'
import { SiteSymmetryDistortionInvestigation } from './SiteSymmetryDistortionInvestigation'
import { InvestigationPortfolio } from './InvestigationPortfolio'
import { InvestigationSynthesis } from './InvestigationSynthesis'

const REGISTERED_IDS = ['quartz-alpha', 'beryl', 'forsterite', 'grossular'] as const

interface SampleNote {
  conditionsNote: string
  caveat: string
}

const SAMPLE_NOTES: Record<string, SampleNote> = {
  'quartz-alpha': {
    conditionsNote: 'Temperature is not machine-readable in the CIF.',
    caveat:
      'Single-crystal X-ray refinement at 1 atm (Levien et al. 1980); the CIF records 100 kPa. COD 9000775 / AMCSD 0000789.',
  },
  beryl: {
    conditionsNote: 'Temperature is not machine-readable in the CIF.',
    caveat:
      'Single-crystal refinement at 100 kPa (Hazen et al. 1986). Sample origin is not recorded in the CIF and none is asserted; the file reports only isotropic displacement parameters.',
  },
  forsterite: {
    conditionsNote: 'Pressure is not machine-readable in the CIF.',
    caveat:
      'Pure synthetic forsterite at 25 °C with 0.16 wt% MnO trace impurity (Smyth & Hazen 1973). This is the end-member determination, not the manganoan hortonolite from the same paper.',
  },
  grossular: {
    conditionsNote: 'Pressure is not machine-readable in the CIF.',
    caveat:
      'Near-end-member grossularite at 25 °C (Meagher 1975); the analysed composition is Ca2.96Mg0.04Al1.95Ti0.05Si3O12 and the record formula is idealized. The CIF cell a = 11.846 Å differs from the published 11.845(2) Å in the last digit.',
  },
}

const EXCLUDED = [
  { name: 'Halite', reason: 'Measured at 3.2 GPa and contains no silicate tetrahedra.' },
  { name: 'Pyrite', reason: 'Powder diffraction record; contains no silicate tetrahedra.' },
  { name: 'Gypsum', reason: 'Neutron powder record; its tetrahedral group is sulfate, not silicate.' },
  { name: 'Rutile', reason: 'Contains no silicate tetrahedra.' },
  { name: 'Calcite', reason: 'Carbonate; contains no silicate tetrahedra.' },
]

const REFERENCES = [
  'Levien, L., Prewitt, C. T., & Weidner, D. J. (1980). Structure and elastic properties of quartz at pressure. American Mineralogist, 65, 920–930.',
  'Hazen, R. M., Au, A. Y., & Finger, L. W. (1986). High-pressure crystal chemistry of beryl (Be3Al2Si6O18) and euclase (BeAlSiO4OH). American Mineralogist, 71, 977–984.',
  'Smyth, J. R., & Hazen, R. M. (1973). The crystal structures of forsterite and hortonolite at several temperatures up to 900 °C. American Mineralogist, 58, 588–593.',
  'Meagher, E. P. (1975). The crystal structures of pyrope and grossularite at elevated temperatures. American Mineralogist, 60, 218–228.',
]

const PUBLISHED = [
  {
    name: 'α-Quartz',
    values: '1.605(1), 1.614(1); mean 1.6092(7)',
    appMean: 1.6091,
    difference: -0.0001,
  },
  {
    name: 'Beryl',
    values: '1.595(2), 1.597(2), 1.619(1) ×2; mean 1.608',
    appMean: 1.6068,
    difference: -0.0012,
  },
  {
    name: 'Forsterite',
    values: '1.615, 1.654, 1.635(2) ×2; mean 1.635',
    appMean: 1.6346,
    difference: -0.0004,
  },
  {
    name: 'Grossular',
    values: '1.647(5) ×4',
    appMean: 1.6469,
    difference: -0.0001,
  },
]

interface Sample {
  record: MineralRecord
  result: SilicateResult
  tetrahedron: SilicateTetrahedron | null
  note: SampleNote
}

function meanOrDash(value: number | null): string {
  return value === null ? '—' : fmtFixed(value, 4)
}

function spaceGroup(record: MineralRecord): string {
  const s = record.structure
  return `${s.spaceGroupName}${s.spaceGroupNumber ? ` (#${s.spaceGroupNumber})` : ''}`
}

export function InvestigationPage() {
  const minerals = useStore((s) => s.minerals)
  const setActiveMineral = useStore((s) => s.setActiveMineral)

  const samples = useMemo<Sample[]>(
    () =>
      REGISTERED_IDS.flatMap((id) => {
        const record = minerals.find((m) => m.id === id)
        if (!record) return []
        const result = silicateTetrahedra(record.structure)
        return [{ record, result, tetrahedron: result.tetrahedra[0] ?? null, note: SAMPLE_NOTES[id] }]
      }),
    [minerals],
  )

  const beryl = samples.find((s) => s.record.id === 'beryl')
  const berylSi = beryl?.tetrahedron ?? null
  const sampleValid =
    samples.length === REGISTERED_IDS.length && samples.every((s) => s.tetrahedron !== null)
  const verdict = evaluateBridgingContrast({
    bridgingMean: sampleValid ? (berylSi?.bridgingMean ?? null) : null,
    nonBridgingMean: sampleValid ? (berylSi?.nonBridgingMean ?? null) : null,
  })
  const verdictClass = verdict.verdict.replace(/\s+/g, '-')

  return (
    <div className="page investigation-page">
      <Reveal>
        <header className="page-head">
          <span className="chip mono">Investigations</span>
          <h1>Pre-registered comparisons</h1>
          <p className="dim">
            Eight coordinate-derived investigations on bundled structures, each with a fixed
            question, explicit rules and stated limitations.
          </p>
        </header>
      </Reveal>

      <InvestigationPortfolio />
      <InvestigationSynthesis />

      <Reveal>
        <header className="inv-investigation-head">
          <span className="chip mono">Investigation 1</span>
          <h2>Si–O tetrahedra</h2>
          <p className="dim">
            A pre-registered, coordinate-derived comparison of silicon–oxygen bond geometry and
            oxygen bridging in four bundled silicate structures.
          </p>
        </header>
      </Reveal>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>A · Registered question</h3>
          <span className="chip mono">primary test · beryl</span>
        </header>
        <blockquote className="inv-question">
          Within beryl, is the Si–O bond to the Si-bridging oxygen (O1, bonded to two Si) shorter
          than the Si–O bonds to the O2 oxygens (bonded to Al, Be and one Si)?
        </blockquote>
        <p>
          <strong>Hypothesis.</strong> If oxygen bridging affects Si–O bond length in beryl, the
          mean Si–O1 distance will be at least {fmtFixed(BRIDGING_VERDICT_THRESHOLD, 3)} Å shorter
          than the mean Si–O2 distance.
        </p>
        <p>
          <strong>Decision rule.</strong> Let Δ = mean(Si–O2) − mean(Si–O1). The result is
          consistent with the hypothesis when Δ ≥ {fmtFixed(BRIDGING_VERDICT_THRESHOLD, 3)} Å,
          inconsistent when Δ ≤ −{fmtFixed(BRIDGING_VERDICT_THRESHOLD, 3)} Å, and insufficient
          contrast otherwise. It is not evaluable when a required sample fails inclusion or
          validation, or when a required category has no bonds.
        </p>
        <div className="inv-rule-grid">
          <div><span className="mono">Δ ≥ +0.010 Å</span><strong>consistent</strong></div>
          <div><span className="mono">Δ ≤ −0.010 Å</span><strong>inconsistent</strong></div>
          <div><span className="mono">−0.010 &lt; Δ &lt; +0.010 Å</span><strong>insufficient contrast</strong></div>
          <div><span className="mono">missing or invalid input</span><strong>not evaluable</strong></div>
        </div>
        <p className="dim small inv-note">
          The 0.010 Å threshold is an operational contrast threshold relative to
          coordinate-rounding uncertainty. It is not a statistical significance level, and it is
          fixed before the result is inspected.
        </p>
      </Reveal>

      <Reveal className="card" delay={100}>
        <header className="card-head">
          <h3>B · Sample</h3>
          <span className="dim small">four bundled silicate records · no imported records</span>
        </header>
        {!sampleValid && (
          <p className="inv-warning">
            The registered sample is incomplete or a required structure produced no tetrahedron in
            the current library. The primary verdict is therefore not evaluable.
          </p>
        )}
        {samples.length > 0 && (
          <div className="inv-sample-grid">
            {samples.map(({ record, note }) => (
              <article className="inv-sample" key={record.id}>
                <header>
                  <Formula formula={record.formula} className="slot-formula" />
                  <strong>{record.name}</strong>
                </header>
                <dl className="slot-stats mono">
                  <div><dt>space group</dt><dd>{spaceGroup(record)}</dd></div>
                  <div><dt>conditions</dt><dd>{record.structure.conditions ?? 'not stated'}</dd></div>
                </dl>
                <p className="dim small">{note.conditionsNote}</p>
                <p className="inv-caveat">{note.caveat}</p>
                <div className="inv-sample-foot">
                  <ProvenanceBadge provenance={record.structure.provenance} compact />
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => setActiveMineral(record.id)}
                  >
                    Open in Explorer →
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="inv-excluded">
          <h4>Excluded from the registered sample</h4>
          <ul>
            {EXCLUDED.map((e) => (
              <li key={e.name}><strong>{e.name}</strong> — {e.reason}</li>
            ))}
          </ul>
          <p className="dim small">
            Imported records are never added to this registered sample, even when they reproduce a
            bundled structure.
          </p>
        </div>
      </Reveal>

      <Reveal className="card" delay={140}>
        <header className="card-head">
          <h3>C · Results</h3>
          <ProvenanceBadge
            provenance={{ kind: 'calculated', source: 'This app · deposited coordinates' }}
            withSource={false}
          />
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Mineral</th>
                <th>Si site × mult.</th>
                <th>CN</th>
                <th>Si-bridging O</th>
                <th>Non-bridging O</th>
                <th>Bridging mean (Å)</th>
                <th>Non-bridging mean (Å)</th>
                <th>Overall range (Å)</th>
              </tr>
            </thead>
            <tbody>
              {samples.map(({ record, tetrahedron }) => (
                <tr key={record.id}>
                  <td><Formula formula={record.formula} /> <span className="dim">· {record.name}</span></td>
                  <td className="mono">{tetrahedron ? `×${tetrahedron.multiplicity}` : '—'}</td>
                  <td className="mono">{tetrahedron?.coordination ?? '—'}</td>
                  <td className="mono">{tetrahedron?.bridgingCount ?? '—'}</td>
                  <td className="mono">{tetrahedron?.nonBridgingCount ?? '—'}</td>
                  <td className="mono">{meanOrDash(tetrahedron?.bridgingMean ?? null)}</td>
                  <td className="mono">{meanOrDash(tetrahedron?.nonBridgingMean ?? null)}</td>
                  <td className="mono">
                    {tetrahedron ? `${fmtFixed(tetrahedron.min, 4)}–${fmtFixed(tetrahedron.max, 4)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h4 className="inv-subhead">Individual Si–O bonds</h4>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Mineral</th>
                <th>O site</th>
                <th>Si–O (Å)</th>
                <th>Classification</th>
              </tr>
            </thead>
            <tbody>
              {samples.flatMap(({ record, tetrahedron }) =>
                tetrahedron
                  ? tetrahedron.bonds.map((bond, i) => (
                      <tr key={`${record.id}-${i}`}>
                        <td>{record.name}</td>
                        <td className="mono">{bond.ligandLabel}</td>
                        <td className="mono">{fmtFixed(bond.length, 4)}</td>
                        <td>
                          <span className={`inv-tag ${bond.siBridging ? 'bridging' : 'nonbridging'}`}>
                            {bond.siBridging ? 'Si-bridging' : 'non-bridging'}
                          </span>
                        </td>
                      </tr>
                    ))
                  : null,
              )}
            </tbody>
          </table>
        </div>
        <p className="dim small inv-note">
          One row per bonded ligand of the core Si site. Repeated labels are symmetry-equivalent
          copies of the same crystallographic oxygen site.
        </p>
      </Reveal>

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>D · Primary verdict</h3>
          <span className="dim small">beryl · fixed rule</span>
        </header>
        <div className={`inv-verdict ${verdictClass}`}>
          <span className="inv-verdict-label">Result</span>
          <strong>{verdict.verdict}</strong>
          {berylSi && verdict.difference !== null ? (
            <p className="mono">
              mean(Si–O2) − mean(Si–O1) = {fmtFixed(berylSi.nonBridgingMean, 4)} −{' '}
              {fmtFixed(berylSi.bridgingMean, 4)} = <strong>{fmtFixed(verdict.difference, 4)} Å</strong>
            </p>
          ) : (
            <p className="mono">Required bridging or non-bridging mean is unavailable.</p>
          )}
        </div>
        <p>
          {verdict.verdict === 'consistent' && verdict.difference !== null
            ? `Δ = ${fmtFixed(verdict.difference, 4)} Å ≥ +0.010 Å, so the observed contrast meets the pre-registered rule: the Si-bridging O1 bonds are shorter than the non-bridging O2 bonds in this beryl structure.`
            : verdict.verdict === 'inconsistent' && verdict.difference !== null
              ? `Δ = ${fmtFixed(verdict.difference, 4)} Å ≤ −0.010 Å, so the observed contrast is opposite to the pre-registered direction.`
              : verdict.verdict === 'insufficient contrast' && verdict.difference !== null
                ? `Δ = ${fmtFixed(verdict.difference, 4)} Å lies within ±0.010 Å, so the contrast is insufficient under the pre-registered rule.`
                : 'The primary verdict cannot be evaluated because the registered sample is incomplete or a required category is unavailable.'}
        </p>
        <p className="dim small">
          The primary verdict uses beryl only. The other three structures are descriptive context
          and do not enter this decision.
        </p>
      </Reveal>

      <Reveal className="card" delay={220}>
        <header className="card-head">
          <h3>E · Cross-structure context</h3>
          <span className="dim small">descriptive only</span>
        </header>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Mineral</th>
                <th>Bridging / total</th>
                <th>Mean Si–O (Å)</th>
                <th>Range (Å)</th>
              </tr>
            </thead>
            <tbody>
              {samples.map(({ record, tetrahedron }) => (
                <tr key={record.id}>
                  <td>{record.name}</td>
                  <td className="mono">
                    {tetrahedron ? `${tetrahedron.bridgingCount} / ${tetrahedron.coordination}` : '—'}
                  </td>
                  <td className="mono">{tetrahedron ? fmtFixed(tetrahedron.mean, 4) : '—'}</td>
                  <td className="mono">
                    {tetrahedron ? `${fmtFixed(tetrahedron.min, 4)}–${fmtFixed(tetrahedron.max, 4)}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Beryl has two of four Si-bridging bonds and a mean Si–O of 1.6068 Å; α-quartz has four of
          four and a mean of 1.6091 Å. Forsterite and grossular have no Si-bridging bonds and longer
          means, 1.6346 Å and 1.6469 Å. These four structures therefore do not show a monotonic
          relationship between bridging fraction and mean Si–O.
        </p>
        <p className="inv-emphasis">
          No general relationship is established. This comparison is descriptive across four
          structures with different compositions, framework connectivities and refined samples; no
          correlation, regression or significance test is performed.
        </p>
      </Reveal>

      <Reveal className="card" delay={260}>
        <header className="card-head">
          <h3>F · Methodology and limitations</h3>
        </header>
        <ul className="inv-method">
          <li>Si–O distances are computed from the deposited fractional coordinates and lattice of the bundled structures.</li>
          <li>The geometry uses a 1×1×1 core plus one boundary shell; only core Si-centred sites are reported.</li>
          <li>Bond criterion: d ≤ 1.25 × (r_cov_i + r_cov_j), with d ≥ 0.4 Å, matching the app's existing geometric criterion.</li>
          <li>Bridging is classified by crystallographic oxygen site, using the maximum Si-neighbour count over all displayed periodic copies. Boundary copies are never classified individually; this prevents the quartz edge under-count.</li>
          <li>A reported tetrahedron requires exactly four bonded O ligands at a core Si site.</li>
          <li>No estimated standard deviations are propagated; the bundled CIFs carry no parenthetical coordinate uncertainties.</li>
          <li>This is a geometric analysis only. It is not a bond-order, bond-valence or oxidation-state analysis.</li>
          <li>No causal claim is made. The primary test is a within-structure contrast; cross-structure values are descriptive.</li>
          <li>Four structures only. Imported records are excluded from the registered sample.</li>
          <li>The threshold and the four-structure sample are fixed. This page offers no sliders, selection controls or user-defined thresholds.</li>
        </ul>
      </Reveal>

      <Reveal className="card" delay={300}>
        <header className="card-head">
          <h3>G · Primary references and validation</h3>
          <span className="dim small">source-reported values are not inputs</span>
        </header>
        <ol className="inv-refs">
          {REFERENCES.map((ref) => <li key={ref}>{ref}</li>)}
        </ol>
        <div className="table-scroll">
          <table className="data-table inv-table">
            <thead>
              <tr>
                <th>Mineral</th>
                <th>Published Si–O (Å)</th>
                <th>This analysis, mean (Å)</th>
                <th>Difference (Å)</th>
              </tr>
            </thead>
            <tbody>
              {PUBLISHED.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td className="mono">{row.values}</td>
                  <td className="mono">{fmtFixed(row.appMean, 4)}</td>
                  <td className="mono">{row.difference > 0 ? '+' : ''}{fmtFixed(row.difference, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="dim small">
          Published values were read from the cited articles and used only for validation. The
          differences are consistent with four-decimal fractional-coordinate rounding in the CIFs
          and the published estimated standard deviations (up to about 0.005 Å here). The beryl
          difference, −0.0012 Å in the mean, is the largest and remains well inside the 0.010 Å
          operational threshold. An independent recomputation from the raw CIF fractional
          coordinates, using a separate minimum-image calculation, agrees with the values on this
          page to better than 0.001 Å.
        </p>
      </Reveal>

      <ForsteriteMgDistortionInvestigation />
      <ForsteriteMgCoordinationInvestigation />
      <SiOConnectivityDistortionInvestigation />
      <BerylBeSiDistortionInvestigation />
      <ForsteriteMgReplicationInvestigation />
      <BerylGrossularAlo6Investigation />
      <SiteSymmetryDistortionInvestigation />
    </div>
  )
}