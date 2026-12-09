import { Component, useEffect, useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import type { MineralRecord } from '../../types/mineral'
import { buildSupercell, findPolyhedra } from '../../lib/crystal'
import { ATOM_INSTANCE_BUDGET, budgetUnavailableMessage, resolveSupercellBudget } from '../../lib/renderBudget'
import { viewerRefs } from '../../lib/export'
import { useActiveMineral, useStore } from '../../state/store'
import { Scene, canvasDpr } from './Scene'
import { Hud } from './Hud'
import { ViewerLegend } from './ViewerLegend'

function ViewerFallback({ mineral }: { mineral: MineralRecord }) {
  const s = mineral.structure
  return (
    <div className="viewer-fallback">
      <svg width="42" height="42" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M16 2 27 9v14L16 30 5 23V9Z" stroke="#7dd3fc" strokeWidth="1.6" />
        <path d="M16 2v28M5 9l11 7 11-7" stroke="#c084fc" strokeWidth="1" opacity=".7" />
      </svg>
      <h3>3D rendering is unavailable on this device</h3>
      <p>
        WebGL could not be initialized. All scientific data remain fully accessible in the tabs below.
      </p>
      <dl className="fallback-data">
        <div><dt>Formula</dt><dd>{mineral.formula}</dd></div>
        <div><dt>System</dt><dd>{s.crystalSystem}</dd></div>
        <div><dt>Space group</dt><dd>{s.spaceGroupName}</dd></div>
        <div><dt>Cell</dt><dd>a {s.lattice.a} Å · c {s.lattice.c} Å</dd></div>
        <div><dt>Atoms in cell</dt><dd>{s.atoms.length}</dd></div>
      </dl>
    </div>
  )
}

function BudgetUnavailable({ mineral }: { mineral: MineralRecord }) {
  const s = mineral.structure
  return (
    <div className="viewer-fallback">
      <svg width="42" height="42" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M16 2 27 9v14L16 30 5 23V9Z" stroke="#7dd3fc" strokeWidth="1.6" />
        <path d="M16 2v28M5 9l11 7 11-7" stroke="#c084fc" strokeWidth="1" opacity=".7" />
      </svg>
      <h3>Structure too large to display in 3D</h3>
      <p>{budgetUnavailableMessage(s.atoms.length)}</p>
      <dl className="fallback-data">
        <div><dt>Formula</dt><dd>{mineral.formula}</dd></div>
        <div><dt>Atoms in cell</dt><dd>{s.atoms.length}</dd></div>
        <div><dt>Display budget</dt><dd>{ATOM_INSTANCE_BUDGET} atom instances</dd></div>
        <div><dt>Smallest supercell</dt><dd>1×1×1</dd></div>
      </dl>
    </div>
  )
}

class ViewerErrorBoundary extends Component<
  { mineral: MineralRecord; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed) return <ViewerFallback mineral={this.props.mineral} />
    return this.props.children
  }
}

export function CrystalViewer() {
  const mineral = useActiveMineral()
  const settings = useStore((s) => s.display)
  const selectedKey = useStore((s) => s.selectedAtom)
  const select = useStore((s) => s.select)

  const budget = useMemo(
    () => resolveSupercellBudget(mineral.structure, settings.completeSurface, settings.supercell),
    [mineral, settings.completeSurface, settings.supercell],
  )
  const effective = budget.effective

  const data = useMemo(
    () =>
      effective
        ? buildSupercell(mineral.structure.atoms, mineral.structure.lattice, effective, settings.completeSurface)
        : null,
    [mineral, effective, settings.completeSurface],
  )

  const polyhedra = useMemo(
    () => (data && settings.showPolyhedra ? findPolyhedra(data.atoms, data.bonds) : []),
    [data, settings.showPolyhedra],
  )

  const neighborCount = useMemo(() => {
    if (!data || selectedKey === null) return 0
    const idx = data.atoms.findIndex((a) => a.key === selectedKey)
    if (idx < 0) return 0
    return data.bonds.filter((b) => b.a === idx || b.b === idx).length
  }, [data, selectedKey])

  useEffect(
    () => () => {
      viewerRefs.gl = null
    },
    [],
  )

  return (
    <div
      className="viewer-card"
      ref={(el) => {
        viewerRefs.container = el
      }}
    >
      <div className="viewer-stage">
        <ViewerErrorBoundary mineral={mineral}>
          {!data || !effective ? (
            <BudgetUnavailable mineral={mineral} />
          ) : (
            <Canvas
              dpr={canvasDpr(settings)}
              gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
              camera={{ position: [14, 9, 15], fov: 42, near: 0.1, far: 300 }}
              onCreated={({ gl }) => {
                viewerRefs.gl = gl
                gl.toneMapping = THREE.ACESFilmicToneMapping
                gl.toneMappingExposure = 1.05
              }}
              onPointerMissed={() => select(null)}
              fallback={<ViewerFallback mineral={mineral} />}
            >
              <Scene
                mineral={mineral}
                data={data}
                supercell={effective}
                polyhedra={polyhedra}
                settings={settings}
                selectedKey={selectedKey}
                onSelect={select}
              />
            </Canvas>
          )}
        </ViewerErrorBoundary>
        {data && <Hud mineral={mineral} data={data} neighborCount={neighborCount} />}
      </div>
      {data && <ViewerLegend mineral={mineral} data={data} budget={budget} />}
    </div>
  )
}