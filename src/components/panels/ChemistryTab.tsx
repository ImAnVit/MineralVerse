import { useMemo } from 'react'
import { useActiveMineral } from '../../state/store'
import {
  elementColor,
  elementInfo,
  molarMass,
  parseFormula,
  weightFractions,
} from '../../lib/chemistry'
import { useStore } from '../../state/store'
import { fmtFixed } from '../../lib/format'
import { ProvenanceBadge } from '../layout/ProvenanceBadge'
import { Reveal } from '../layout/Reveal'
import { Formula } from '../ui/primitives'
import type { PropertyValue } from '../../types/mineral'

const CALC = { kind: 'calculated' as const, source: 'This app · IUPAC 2021 masses' }
const OX = { kind: 'encyclopedic' as const, source: 'Standard oxidation states' }

function PropertyRow({ p }: { p: PropertyValue }) {
  return (
    <tr>
      <td>{p.label}</td>
      <td className="prop-value">{p.value}</td>
      <td><ProvenanceBadge provenance={p.provenance} compact /></td>
    </tr>
  )
}

export function ChemistryTab() {
  const mineral = useActiveMineral()
  const palette = useStore((s) => s.display.palette)
  const props = mineral.properties

  const comp = useMemo(() => {
    const parts = parseFormula(mineral.formula)
    const M = molarMass(mineral.formula)
    const wt = weightFractions(mineral.formula)
    return { parts, M, wt }
  }, [mineral.formula])

  const propertyRows: PropertyValue[] = props
    ? [
        props.hardness,
        props.density,
        props.luster,
        props.streak,
        props.fracture,
        props.cleavage,
        props.tenacity,
        props.diaphaneity,
        props.piezoelectric,
        props.meltingPoint,
        props.phaseTransition,
        ...props.optical,
      ]
    : []

  return (
    <div className="tab-grid">
      <Reveal className="card wide">
        <header className="card-head">
          <h3>Composition</h3>
          <ProvenanceBadge provenance={CALC} compact />
        </header>
        <div className="chem-top">
          <Formula formula={mineral.formula} className="chem-formula" />
          <div className="chem-mass">
            <span className="dim small">Molar mass</span>
            <span className="mono chem-mass-value">{fmtFixed(comp.M, 3)} g/mol</span>
          </div>
        </div>
        <div className="wt-bar" role="img" aria-label="Weight composition bar">
          {comp.wt.map((w) => (
            <span
              key={w.element}
              className="wt-seg"
              style={{ width: `${w.fraction * 100}%`, background: elementColor(w.element, palette) }}
              title={`${w.element} · ${(w.fraction * 100).toFixed(2)} wt%`}
            />
          ))}
        </div>
        <div className="element-cards">
          {comp.parts.map((p) => {
            const info = elementInfo(p.element)
            const wt = comp.wt.find((w) => w.element === p.element)
            return (
              <div key={p.element} className="element-card" style={{ ['--el' as string]: elementColor(p.element, palette) }}>
                <div className="element-symbol">{p.element}</div>
                <div className="element-name">{info.name}</div>
                <dl className="element-data mono">
                  <div><dt>Z</dt><dd>{info.z || '—'}</dd></div>
                  <div><dt>Mass</dt><dd>{info.mass ? fmtFixed(info.mass, 3) : '—'}</dd></div>
                  <div><dt>Atoms / f.u.</dt><dd>{p.count}</dd></div>
                  <div><dt>wt%</dt><dd>{wt ? (wt.fraction * 100).toFixed(2) : '—'}</dd></div>
                  <div><dt>r꜀ₒᵥ (Å)</dt><dd>{fmtFixed(info.covalentRadius, 2)}</dd></div>
                  <div><dt>rᵥW (Å)</dt><dd>{fmtFixed(info.vdwRadius, 2)}</dd></div>
                  <div><dt>χ (Pauling)</dt><dd>{info.electronegativity ?? '—'}</dd></div>
                </dl>
              </div>
            )
          })}
        </div>
        <p className="dim small">
          Counts per formula unit; masses are IUPAC/CIAAW 2021 conventional atomic weights.
          Radii: Cordero et al. (2008) covalent, Bondi (1964) van der Waals.
        </p>
      </Reveal>

      {props ? (
        <>
          <Reveal className="card wide" delay={60}>
            <header className="card-head">
              <h3>Physical &amp; optical properties</h3>
              <span className="dim small">hover a badge for its source</span>
            </header>
            <div className="table-scroll">
              <table className="data-table props-table">
                <thead>
                  <tr><th>Property</th><th>Value</th><th>Provenance</th></tr>
                </thead>
                <tbody>
                  {propertyRows.map((p) => (
                    <PropertyRow key={p.label} p={p} />
                  ))}
                </tbody>
              </table>
            </div>
            {propertyRows.some((p) => p.note) && (
              <div className="prop-notes">
                {propertyRows.filter((p) => p.note).map((p) => (
                  <p key={p.label} className="dim small"><strong>{p.label}:</strong> {p.note}</p>
                ))}
              </div>
            )}
          </Reveal>

          {props.oxidationStates.length > 0 && (
            <Reveal className="card" delay={90}>
              <header className="card-head">
                <h3>Oxidation states</h3>
                <ProvenanceBadge provenance={OX} compact />
              </header>
              <div className="ox-row">
                {props.oxidationStates.map((o) => (
                  <span key={o.element} className="ox-chip mono">
                    <span className="element-dot" style={{ background: elementColor(o.element, palette) }} />
                    {o.element}<sup>{o.state}</sup>
                  </span>
                ))}
              </div>
              <p className="dim small">Formal oxidation states for charge balance in {mineral.formula}.</p>
            </Reveal>
          )}

          <Reveal className="card" delay={120}>
            <header className="card-head">
              <h3>Bonding &amp; framework</h3>
              <ProvenanceBadge provenance={props.bonding.provenance} compact />
            </header>
            <p className="body-text">{props.bonding.text}</p>
          </Reveal>
        </>
      ) : (
        <Reveal className="card wide" delay={60}>
          <div className="empty-state">
            <h3>No curated chemistry block for this record</h3>
            <p>
              Imported CIF files provide the crystal structure only. Composition above is calculated
              from the parsed formula; physical, optical and bonding properties are curated per
              mineral and will be added for bundled species in future releases.
            </p>
          </div>
        </Reveal>
      )}
    </div>
  )
}