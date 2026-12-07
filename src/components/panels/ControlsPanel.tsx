import { useActiveMineral, useStore, type BackgroundId, type DisplayMode, type Quality } from '../../state/store'
import type { PaletteId } from '../../lib/chemistry'
import { exportCif, exportRecordJson, exportScreenshot } from '../../lib/export'
import {
  ATOM_INSTANCE_BUDGET,
  budgetUnavailableMessage,
  clampSupercell,
  formatAtomCount,
  formatSupercell,
  maxEqualSupercell,
} from '../../lib/renderBudget'
import { Select, Slider, Stepper, Toggle } from '../ui/primitives'

export function ControlsPanel() {
  const mineral = useActiveMineral()
  const display = useStore((s) => s.display)
  const setDisplay = useStore((s) => s.setDisplay)
  const setMode = useStore((s) => s.setMode)
  const setSupercellAxis = useStore((s) => s.setSupercellAxis)
  const resetDisplay = useStore((s) => s.resetDisplay)
  const pushToast = useStore((s) => s.pushToast)

  const maxSupercell = maxEqualSupercell(mineral.structure, display.completeSurface)
  const effective = clampSupercell(display.supercell, maxSupercell)

  const screenshot = () => {
    if (exportScreenshot(mineral.id)) pushToast('Screenshot saved as PNG', 'success')
    else pushToast('Screenshot unavailable — open the Explorer first', 'warning')
  }

  return (
    <section className="card controls-panel" aria-label="Display controls">
      <header className="card-head">
        <h2>Display controls</h2>
        <button type="button" className="btn ghost small" onClick={() => { resetDisplay(); pushToast('Display settings reset', 'info') }}>
          Reset
        </button>
      </header>

      <fieldset className="control-group">
        <legend>Render</legend>
        <Select<DisplayMode>
          label="Mode"
          value={display.mode}
          onChange={setMode}
          options={[
            { value: 'ball-stick', label: 'Ball & stick' },
            { value: 'spacefill', label: 'Space-filling (vdW)' },
            { value: 'polyhedral', label: 'Polyhedral (SiO₄)' },
            { value: 'framework', label: 'Framework (bonds)' },
          ]}
        />
        <Select<PaletteId>
          label="Palette"
          value={display.palette}
          onChange={(palette) => setDisplay({ palette })}
          options={[
            { value: 'jmol', label: 'Jmol / CPK standard' },
            { value: 'mineralverse', label: 'MineralVerse' },
            { value: 'publication', label: 'Publication (muted)' },
          ]}
        />
        <Select<Quality>
          label="Quality"
          value={display.quality}
          onChange={(quality) => setDisplay({ quality })}
          options={[
            { value: 'low', label: 'Low — fastest' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High — full effects' },
          ]}
        />
        <Select<BackgroundId>
          label="Backdrop"
          value={display.background}
          onChange={(background) => setDisplay({ background })}
          options={[
            { value: 'space', label: 'Deep space' },
            { value: 'graphite', label: 'Graphite' },
            { value: 'blueprint', label: 'Blueprint' },
          ]}
        />
      </fieldset>

      <fieldset className="control-group">
        <legend>Geometry</legend>
        {maxSupercell === 0 ? (
          <p className="control-hint warn">{budgetUnavailableMessage(mineral.structure.atoms.length)}</p>
        ) : (
          <>
            <div className="stepper-row">
              <Stepper label="a ×" value={effective[0]} min={1} max={maxSupercell} onChange={(v) => setSupercellAxis(0, v)} />
              <Stepper label="b ×" value={effective[1]} min={1} max={maxSupercell} onChange={(v) => setSupercellAxis(1, v)} />
              <Stepper label="c ×" value={effective[2]} min={1} max={maxSupercell} onChange={(v) => setSupercellAxis(2, v)} />
            </div>
            <p className="control-hint">
              Display budget {formatAtomCount(ATOM_INSTANCE_BUDGET)} atoms per view · maximum{' '}
              {formatSupercell([maxSupercell, maxSupercell, maxSupercell])} for this cell.
            </p>
          </>
        )}
        <Slider
          label="Atom scale"
          value={display.atomScale}
          min={0.2}
          max={1.4}
          step={0.05}
          onChange={(atomScale) => setDisplay({ atomScale })}
          format={(v) => `${v.toFixed(2)}×`}
        />
        <Slider
          label="Bond radius"
          value={display.bondRadius}
          min={0.03}
          max={0.16}
          step={0.005}
          onChange={(bondRadius) => setDisplay({ bondRadius })}
          format={(v) => `${v.toFixed(3)} Å`}
        />
        <Toggle
          label="Complete surface coordination"
          checked={display.completeSurface}
          onChange={(completeSurface) => setDisplay({ completeSurface })}
          hint="Add periodic images so surface atoms keep their full coordination"
        />
      </fieldset>

      <fieldset className="control-group">
        <legend>Overlays</legend>
        <Toggle label="Atoms" checked={display.showAtoms} onChange={(showAtoms) => setDisplay({ showAtoms })} />
        <Toggle label="Bonds" checked={display.showBonds} onChange={(showBonds) => setDisplay({ showBonds })} />
        <Toggle label="Coordination polyhedra" checked={display.showPolyhedra} onChange={(showPolyhedra) => setDisplay({ showPolyhedra })} />
        <Toggle label="Unit cell" checked={display.showCell} onChange={(showCell) => setDisplay({ showCell })} />
        <Toggle label="Crystallographic axes" checked={display.showAxes} onChange={(showAxes) => setDisplay({ showAxes })} />
        <Toggle label="Element labels" checked={display.showLabels} onChange={(showLabels) => setDisplay({ showLabels })} />
        <Toggle label="Reference grid" checked={display.showGrid} onChange={(showGrid) => setDisplay({ showGrid })} />
      </fieldset>

      <fieldset className="control-group">
        <legend>Motion &amp; atmosphere</legend>
        <Toggle label="Auto-rotate" checked={display.autoRotate} onChange={(autoRotate) => setDisplay({ autoRotate })} />
        <Slider
          label="Rotation speed"
          value={display.rotateSpeed}
          min={0.1}
          max={3}
          step={0.1}
          onChange={(rotateSpeed) => setDisplay({ rotateSpeed })}
          format={(v) => `${v.toFixed(1)}×`}
        />
        <Toggle
          label="Glow (bloom)"
          checked={display.bloom}
          onChange={(bloom) => setDisplay({ bloom })}
          hint="Disabled automatically at Low quality"
        />
      </fieldset>

      <fieldset className="control-group">
        <legend>Export</legend>
        <div className="export-row">
          <button type="button" className="btn ghost small" onClick={screenshot}>PNG view</button>
          <button type="button" className="btn ghost small" onClick={() => { exportRecordJson(mineral); pushToast('MineralRecord JSON exported', 'success') }}>JSON record</button>
          <button type="button" className="btn ghost small" onClick={() => { exportCif(mineral); pushToast('Source CIF exported', 'success') }}>Source CIF</button>
        </div>
      </fieldset>
    </section>
  )
}