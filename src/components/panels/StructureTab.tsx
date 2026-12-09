import { useMemo } from 'react'
import { useActiveMineral, useStore } from '../../state/store'
import { buildSupercell, geometryStats } from '../../lib/crystal'
import { fmtFixed, fmtRange, fmtSu } from '../../lib/format'
import { exportCif } from '../../lib/export'
import { DISTORTION_NOTE, distortionAnalysis, type PolyhedralKind, type PolyhedralResult } from '../../lib/polyhedral'
import { analyzeSiteSymmetry, type SiteSymmetryClassificationStatus } from '../../lib/siteSymmetry'
import type { Quantity, ReportedGeometryRow } from '../../types/mineral'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'

const CALC = { kind: 'calculated' as const, source: 'This app · from imported cell' }
const ENC = { kind: 'encyclopedic' as const, source: 'Crystallographic reference' }
const REPORTED = { kind: 'experimental' as const, source: 'Source CIF · depositor-reported' }

const KIND_LABEL: Record<PolyhedralKind, string> = {
  tetrahedral: 'tetrahedral',
  octahedral: 'octahedral',
  'trigonal-oxyanion': 'trigonal (oxyanion)',
}

const SITE_SYMMETRY_STATUS: Record<SiteSymmetryClassificationStatus, { label: string; className: string }> = {
  confirmed: { label: 'Confirmed', className: 'status-pass' },
  'rounding-compatible': { label: 'Rounding-compatible', className: 'status-review' },
  unresolved: { label: 'Unresolved', className: 'status-unresolved' },
  unsupported: { label: 'Unsupported', className: 'status-not-established' },
  'invalid-operations': { label: 'Invalid operations', className: 'status-fail' },
}

function coordinationOf(result: PolyhedralResult | undefined): number | string {
  if (!result) return '—'
  return result.supported ? result.metrics.coordination : result.coordination
}

// Exactly what the depositor wrote, parenthetical e.s.d. included.
function literalOf(q: Quantity | null | undefined): string {
  if (!q || q.status !== 'present' || !q.literal) return '—'
  return q.literal.trim()
}

function suOf(q: Quantity | null | undefined): string {
  if (!q || q.status !== 'present') return '—'
  return q.su === null ? 'Not reported' : fmtSu(q.su)
}

function suShort(q: Quantity | null | undefined): string {
  return q && q.status === 'present' && q.su !== null ? fmtSu(q.su) : '—'
}

function geometryTable(
  rows: ReportedGeometryRow[],
  quantity: 'Distance' | 'Angle',
  unit: string,
) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Atoms</th>
            <th>Symmetry codes</th>
            <th>{quantity} as deposited ({unit})</th>
            <th>Reported e.s.d. ({unit})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td className="mono">{row.labels.join('–')}</td>
              <td className="mono">{row.symmetry.join(' · ')}</td>
              <td className="mono">{literalOf(row.value)}</td>
              <td className="mono">{suOf(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function StructureTab() {
  const mineral = useActiveMineral()
  const pushToast = useStore((s) => s.pushToast)
  const s = mineral.structure

  const stats = useMemo(() => {
    const cell = buildSupercell(s.atoms, s.lattice, [1, 1, 1], true)
    return geometryStats(cell.atoms, cell.bonds)
  }, [s])

  const hasUij = s.sites.some((site) => site.uij !== null)
  const enantiomorphic = s.spaceGroupNumber === 152 || s.spaceGroupNumber === 154
  const reported = s.reported
  const cellReported: { label: string; unit: string; q: Quantity }[] = reported
    ? [
        { label: 'a', unit: 'Å', q: reported.cell.a },
        { label: 'b', unit: 'Å', q: reported.cell.b },
        { label: 'c', unit: 'Å', q: reported.cell.c },
        { label: 'α', unit: '°', q: reported.cell.alpha },
        { label: 'β', unit: '°', q: reported.cell.beta },
        { label: 'γ', unit: '°', q: reported.cell.gamma },
        { label: 'V', unit: 'Å³', q: reported.cell.volume },
        ...(reported.cell.codOriginalVolume.status === 'present'
          ? [{ label: 'V (COD original cell)', unit: 'Å³', q: reported.cell.codOriginalVolume }]
          : []),
      ]
    : []

  const distortion = useMemo(() => distortionAnalysis(s), [s])
  const siteSymmetry = useMemo(() => analyzeSiteSymmetry(s), [s])
  const distortionBySite = useMemo(
    () => new Map(distortion.sites.map((site) => [site.siteIndex, site.result])),
    [distortion],
  )
  const excludedSites = distortion.sites.filter((site) => !site.result.supported)

  return (
    <div className="tab-grid">
      <Reveal className="card">
        <header className="card-head">
          <h3>Lattice parameters</h3>
          <ProvenanceBadge provenance={s.provenance} compact />
        </header>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>a (Å)</th><th>b (Å)</th><th>c (Å)</th><th>α (°)</th><th>β (°)</th><th>γ (°)</th><th>V (Å³)</th><th>Z</th></tr>
            </thead>
            <tbody>
              <tr className="mono">
                <td>{fmtFixed(s.lattice.a, 4)}</td>
                <td>{fmtFixed(s.lattice.b, 4)}</td>
                <td>{fmtFixed(s.lattice.c, 4)}</td>
                <td>{fmtFixed(s.lattice.alpha, 2)}</td>
                <td>{fmtFixed(s.lattice.beta, 2)}</td>
                <td>{fmtFixed(s.lattice.gamma, 2)}</td>
                <td>{fmtFixed(s.volume, 3)}</td>
                <td>{s.z ?? '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="dim small">
          {s.crystalSystem} system · space group {s.spaceGroupName}
          {s.spaceGroupNumber ? ` (No. ${s.spaceGroupNumber})` : ''} · {s.symmetryOperations.length} symmetry operations
          {s.conditions ? ` · refinement conditions: ${s.conditions}` : ''}
        </p>

        {reported && (
          <>
            <header className="card-head">
              <h4>As deposited, with reported e.s.d.s</h4>
              <ProvenanceBadge provenance={REPORTED} compact />
            </header>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr><th>Quantity</th><th>Deposited literal</th><th>Reported e.s.d.</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {cellReported.map(({ label, unit, q }) => (
                    <tr key={label}>
                      <td>{label} ({unit})</td>
                      <td className="mono">{literalOf(q)}</td>
                      <td className="mono">{suOf(q)}</td>
                      <td className="dim">
                        {q.status !== 'present'
                          ? 'Not deposited'
                          : q.su === null
                            ? 'Value reported · e.s.d. not reported'
                            : 'Depositor-reported e.s.d.'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="dim small">
              Values are the depositor's literal CIF text. The e.s.d. is the parenthetical
              standard uncertainty, applied to the last decimal places. Where the source gives
              none, the uncertainty is unavailable — no value is estimated, inferred from
              rounding, or propagated.
            </p>
          </>
        )}

        {enantiomorphic && (
          <p className="callout">
            <ProvenanceBadge provenance={ENC} compact />
            This space group is enantiomorphic: the structure occurs in left- and right-handed
            forms (P3₁21 / P3₂21 for quartz). The CIF describes one hand; the opposite hand is
            its mirror image and is equally valid physically.
          </p>
        )}
      </Reveal>

      <Reveal className="card" delay={60}>
        <header className="card-head">
          <h3>Symmetry operations</h3>
          <ProvenanceBadge provenance={s.provenance} compact />
        </header>
        <ol className="symop-list mono">
          {s.symmetryOperations.map((op, i) => (
            <li key={i}>{op}</li>
          ))}
        </ol>
        <p className="dim small">
          As listed in the source CIF. The app expands these operations onto the asymmetric
          sites and deduplicates periodic images (fractional tolerance 0.005).
        </p>
      </Reveal>

      <Reveal className="card wide" delay={90}>
        <header className="card-head">
          <h3>Crystallographic sites</h3>
          <ProvenanceBadge provenance={s.provenance} compact />
        </header>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Site</th><th>Element</th><th>x</th><th>y</th><th>z</th><th>e.s.d. x / y / z</th>
                <th>Occupancy</th><th>Multiplicity</th><th>Wyckoff</th><th>Uiso (Å²)</th>
                <th>CN</th><th>Polyhedron</th><th>⟨l⟩ (Å)</th><th>Δ (%)</th><th>λ</th><th>σ² (°²)</th>
              </tr>
            </thead>
            <tbody>
              {s.sites.map((site, siteIndex) => {
                const result = distortionBySite.get(siteIndex)
                return (
                  <tr key={siteIndex}>
                    <td className="mono">{site.label}</td>
                    <td>{site.element}</td>
                    <td className="mono">{fmtFixed(site.fract[0], 5)}</td>
                    <td className="mono">{fmtFixed(site.fract[1], 5)}</td>
                    <td className="mono">{fmtFixed(site.fract[2], 5)}</td>
                    <td className="mono">
                      {[0, 1, 2].map((axis) => suShort(site.reported?.fract[axis])).join(' / ')}
                    </td>
                    <td className="mono">{fmtFixed(site.occupancy, 3)}</td>
                    <td className="mono">{site.multiplicity}</td>
                    <td className="mono">{site.wyckoff ?? '—'}</td>
                    <td className="mono">{site.reported ? literalOf(site.reported.uiso) : '—'}</td>
                    <td className="mono">{coordinationOf(result)}</td>
                    <td>
                      {result?.supported ? KIND_LABEL[result.metrics.kind] : '—'}
                    </td>
                    <td className="mono">
                      {result?.supported ? fmtFixed(result.metrics.meanBondLength, 3) : '—'}
                    </td>
                    <td className="mono">
                      {result?.supported ? fmtFixed(result.metrics.bondLengthDistortion, 3) : '—'}
                    </td>
                    <td className="mono">
                      {result?.supported && result.metrics.quadraticElongation !== null
                        ? fmtFixed(result.metrics.quadraticElongation, 4)
                        : '—'}
                    </td>
                    <td className="mono">
                      {result?.supported ? fmtFixed(result.metrics.angularVariance, 2) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="dim small">
          Asymmetric-unit coordinates from the CIF. The full unit cell contains {s.atoms.length} atoms
          after symmetry expansion. The e.s.d. column reproduces each coordinate's deposited
          parenthetical uncertainty; “—” means the source deposits none, so the uncertainty is
          unavailable. Uiso is shown exactly as deposited and is a displacement parameter — it is
          never used as a coordinate uncertainty.
        </p>
        {excludedSites.length > 0 && (
          <div>
            <p className="dim small">
              <strong>Excluded from distortion analysis</strong> — outside the supported
              envelope, listed for completeness:
            </p>
            {excludedSites.map((site) => (
              <p key={site.siteIndex} className="dim small">
                — <span className="mono">{site.label}</span> ({site.element}, CN{' '}
                {!site.result.supported ? site.result.coordination : '—'}):{' '}
                {!site.result.supported ? site.result.reason : ''}
              </p>
            ))}
          </div>
        )}
        <p className="dim small">
          <ProvenanceBadge provenance={CALC} compact /> {DISTORTION_NOTE}
        </p>
        <p className="callout">
          Δ, λ and σ² are point estimates computed from the deposited coordinates.{' '}
          <strong>Uncertainty unavailable — refinement covariance information is not deposited.</strong>{' '}
          The depositor-reported bond e.s.d.s shown elsewhere are not propagated to these metrics.
        </p>
      </Reveal>

      <Reveal className="card wide" delay={100}>
        <header className="card-head">
          <h3>Site symmetry</h3>
          <ProvenanceBadge provenance={CALC} compact />
        </header>
        {!siteSymmetry.operationsValid && (
          <p className="callout warn">
            <strong>Site symmetry was not evaluated.</strong>{' '}
            {siteSymmetry.operationErrors.length > 0
              ? siteSymmetry.operationErrors.join(' ')
              : 'The supplied symmetry-operation set is invalid.'}
          </p>
        )}
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Site</th><th>Element</th><th>x</th><th>y</th><th>z</th>
                <th>Point group</th><th>Stabilizer order</th><th>Literal order</th>
                <th>Status</th><th>Orbit size</th><th>Multiplicity check</th><th>Stabilizer operations</th>
              </tr>
            </thead>
            <tbody>
              {siteSymmetry.sites.map((entry) => {
                const status = SITE_SYMMETRY_STATUS[entry.classificationStatus]
                return (
                  <tr key={entry.siteIndex}>
                    <td className="mono">{entry.siteLabel}</td>
                    <td>{entry.element}</td>
                    <td className="mono">{fmtFixed(s.sites[entry.siteIndex].fract[0], 5)}</td>
                    <td className="mono">{fmtFixed(s.sites[entry.siteIndex].fract[1], 5)}</td>
                    <td className="mono">{fmtFixed(s.sites[entry.siteIndex].fract[2], 5)}</td>
                    <td className="mono">{entry.classification ?? '—'}</td>
                    <td className="mono">{entry.stabilizerOrder}</td>
                    <td className="mono">{entry.literalStabilizerOrder}</td>
                    <td><span className={`mono ${status.className}`}>{status.label}</span></td>
                    <td className="mono">{entry.orbitSize ?? '—'}</td>
                    <td className="mono">
                      {entry.multiplicityComparison === 'matches'
                        ? 'matches'
                        : entry.multiplicityComparison === 'differs'
                          ? 'differs'
                          : 'not evaluable'}
                    </td>
                    <td>
                      {entry.stabilizerOperations.length > 0 ? (
                        <details className="cif-details">
                          <summary>{entry.stabilizerOperations.length} operation(s)</summary>
                          <ol className="symop-list mono">
                            {entry.stabilizerOperations.map((operation) => (
                              <li key={operation.id}>{operation.index + 1}. {operation.expression}</li>
                            ))}
                          </ol>
                        </details>
                      ) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {siteSymmetry.operationsValid && siteSymmetry.sites.some((entry) => entry.classificationStatus !== 'confirmed') && (
          <div>
            {siteSymmetry.sites.filter((entry) => entry.classificationStatus !== 'confirmed').map((entry) => (
              <p key={entry.siteIndex} className="dim small">
                <strong>{entry.siteLabel}:</strong> {entry.classificationDetail}
              </p>
            ))}
          </div>
        )}
        <p className="dim small">
          <ProvenanceBadge provenance={CALC} compact /> {siteSymmetry.method}
        </p>
        <p className="callout">
          Site symmetry is derived only from the supplied operations and fractional coordinates.
          No Wyckoff position is assigned, and no symmetry is inferred from coordination-polyhedron geometry.
        </p>
      </Reveal>

      {reported && (reported.bonds.length > 0 || reported.angles.length > 0) && (
        <Reveal className="card wide" delay={105}>
          <header className="card-head">
            <h3>Reported geometry (source CIF)</h3>
            <ProvenanceBadge provenance={REPORTED} compact />
          </header>
          <p className="dim small">
            Interatomic distances and angles exactly as deposited in the refinement's
            <span className="mono"> _geom_</span> loops, with the depositor's parenthetical e.s.d.s.
            These are source evidence, distinct from the calculated “Bond geometry” and “Bond angles”
            cards below, which apply a distance criterion to the symmetry-expanded cell.
          </p>
          {reported.bonds.length > 0 && (
            <>
              <h4>Bond distances ({reported.bonds.length})</h4>
              {geometryTable(reported.bonds, 'Distance', 'Å')}
            </>
          )}
          {reported.angles.length > 0 && (
            <>
              <h4>Bond angles ({reported.angles.length})</h4>
              {geometryTable(reported.angles, 'Angle', '°')}
            </>
          )}
          <p className="dim small">
            “Not reported” means the source deposits no e.s.d. for that row; it is never shown as
            zero and is never inferred from the number of decimals.
          </p>
        </Reveal>
      )}

      {hasUij && (
        <Reveal className="card wide" delay={120}>
          <header className="card-head">
            <h3>Anisotropic displacement parameters</h3>
            <ProvenanceBadge provenance={s.provenance} compact />
          </header>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Site</th><th>U₁₁</th><th>U₂₂</th><th>U₃₃</th><th>U₁₂</th><th>U₁₃</th><th>U₂₃</th></tr>
              </thead>
              <tbody>
                {s.sites.filter((site) => site.uij !== null).map((site) => (
                  <tr key={site.label} className="mono">
                    <td>{site.label}</td>
                    {site.uij!.map((u, i) => (
                      <td key={i}>
                        {site.reported?.uij ? literalOf(site.reported.uij[i]) : fmtFixed(u, 5)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dim small">
            Uᵢⱼ in Å², exactly as refined and deposited in the source CIF; parenthetical e.s.d.s
            are the depositor's. Displacement parameters are not coordinate uncertainties, and no
            geometry uncertainty is derived from them.
          </p>
        </Reveal>
      )}

      <Reveal className="card" delay={150}>
        <header className="card-head">
          <h3>Bond geometry</h3>
          <ProvenanceBadge provenance={CALC} compact />
        </header>
        <table className="data-table">
          <thead>
            <tr><th>Pair</th><th>n</th><th>Min (Å)</th><th>Max (Å)</th><th>Mean (Å)</th></tr>
          </thead>
          <tbody>
            {stats.bondStats.map((b) => (
              <tr key={b.pair}>
                <td>{b.pair}</td>
                <td className="mono">{b.count}</td>
                <td className="mono">{fmtFixed(b.min, 3)}</td>
                <td className="mono">{fmtFixed(b.max, 3)}</td>
                <td className="mono">{fmtFixed(b.mean, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="dim small">
          Computed from a 1×1×1 cell with periodic surface completion. Bonds are detected when
          d ≤ 1.25 × (r꜀ₒᵥᵢ + r꜀ₒᵥⱼ); the criterion is geometric, not a bond-order analysis.
          These values carry no uncertainty; depositor-reported distances with e.s.d.s appear
          in the Reported geometry card.
        </p>
      </Reveal>

      <Reveal className="card" delay={180}>
        <header className="card-head">
          <h3>Bond angles</h3>
          <ProvenanceBadge provenance={CALC} compact />
        </header>
        <table className="data-table">
          <thead>
            <tr><th>Angle</th><th>n</th><th>Range (°)</th><th>Mean (°)</th></tr>
          </thead>
          <tbody>
            {stats.angleStats.map((a) => (
              <tr key={a.label}>
                <td>{a.label}</td>
                <td className="mono">{a.count}</td>
                <td className="mono">{fmtRange(a.min, a.max, 1)}</td>
                <td className="mono">{fmtFixed(a.mean, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>

      <Reveal className="card wide" delay={210}>
        <header className="card-head">
          <h3>Validation &amp; source file</h3>
          <span className="chip mono">schema 1.0.0</span>
        </header>
        <div className="validation">
          {s.validation.errors.length === 0 && s.validation.warnings.length === 0 && (
            <p className="val-ok">✓ CIF passed all parser checks — no errors, no warnings.</p>
          )}
          {s.validation.errors.map((e, i) => (
            <p key={`e${i}`} className="val-error">✕ {e}</p>
          ))}
          {s.validation.warnings.map((w, i) => (
            <p key={`w${i}`} className="val-warn">⚠ {w}</p>
          ))}
          {s.validation.info.map((n, i) => (
            <p key={`i${i}`} className="dim small">ℹ {n}</p>
          ))}
        </div>
        <details className="cif-details">
          <summary>View raw CIF ({s.rawCif.split('\n').length} lines)</summary>
          <pre className="cif-pre mono">{s.rawCif}</pre>
        </details>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => { exportCif(mineral); pushToast('Source CIF exported', 'success') }}
        >
          Download source CIF
        </button>
      </Reveal>
    </div>
  )
}