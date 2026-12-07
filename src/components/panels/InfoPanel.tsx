import { useMemo } from 'react'
import { useActiveMineral, useStore } from '../../state/store'
import { densityFromCell } from '../../lib/crystal'
import { molarMass } from '../../lib/chemistry'
import { fmtFixed } from '../../lib/format'
import { Formula } from '../ui/primitives'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'

export function InfoPanel() {
  const mineral = useActiveMineral()
  const setPage = useStore((s) => s.setPage)
  const s = mineral.structure

  const derived = useMemo(() => {
    const M = molarMass(mineral.formula)
    const rho = s.z ? densityFromCell(s.z, M, s.volume) : null
    return { M, rho }
  }, [mineral.formula, s.z, s.volume])

  const calcProv = { kind: 'calculated' as const, source: 'This app · from imported cell' }

  return (
    <section className="card info-panel" aria-label="Mineral information">
      <header className="card-head">
        <h2>Mineral</h2>
        <ProvenanceBadge provenance={s.provenance} compact />
      </header>
      <div className="info-identity">
        <Formula formula={mineral.formula} className="info-formula" />
        <div>
          <div className="info-name">{mineral.name}</div>
          <div className="info-sub dim">
            {s.crystalSystem} · {s.spaceGroupName}
            {s.spaceGroupNumber ? ` (No. ${s.spaceGroupNumber})` : ''}
          </div>
        </div>
      </div>

      <dl className="info-grid">
        <div>
          <dt>a</dt>
          <dd className="mono">{fmtFixed(s.lattice.a, 4)} Å</dd>
        </div>
        <div>
          <dt>b</dt>
          <dd className="mono">{fmtFixed(s.lattice.b, 4)} Å</dd>
        </div>
        <div>
          <dt>c</dt>
          <dd className="mono">{fmtFixed(s.lattice.c, 4)} Å</dd>
        </div>
        <div>
          <dt>α · β · γ</dt>
          <dd className="mono">
            {fmtFixed(s.lattice.alpha, 1)}° · {fmtFixed(s.lattice.beta, 1)}° · {fmtFixed(s.lattice.gamma, 1)}°
          </dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd className="mono">{fmtFixed(s.volume, 2)} Å³</dd>
        </div>
        <div>
          <dt>Z</dt>
          <dd className="mono">{s.z ?? '—'}</dd>
        </div>
        <div>
          <dt>Molar mass</dt>
          <dd className="mono">{fmtFixed(derived.M, 3)} g/mol</dd>
        </div>
        <div>
          <dt>ρ (calculated)</dt>
          <dd className="mono">{derived.rho ? `${fmtFixed(derived.rho, 3)} g/cm³` : '—'}</dd>
        </div>
        {s.densityDiffraction !== null && (
          <div>
            <dt>ρ (CIF, diffraction)</dt>
            <dd className="mono">{fmtFixed(s.densityDiffraction, 3)} g/cm³</dd>
          </div>
        )}
        {s.conditions && (
          <div>
            <dt>Conditions</dt>
            <dd className="mono">{s.conditions}</dd>
          </div>
        )}
      </dl>

      <div className="info-prov">
        <div className="info-prov-row">
          <ProvenanceBadge provenance={s.provenance} />
        </div>
        <p className="dim small">{s.provenance.detail}</p>
        {(s.provenance.retrieved ?? s.provenance.accessed) && (
          <p className="dim small">Retrieved {s.provenance.retrieved ?? s.provenance.accessed} · {s.atoms.length} atoms in unit cell</p>
        )}
        <div className="info-prov-row">
          <ProvenanceBadge provenance={calcProv} />
          <span className="dim small">mass, density &amp; geometry derived live</span>
        </div>
        <button type="button" className="btn ghost small" onClick={() => setPage('data')}>
          All sources &amp; methods →
        </button>
      </div>
    </section>
  )
}