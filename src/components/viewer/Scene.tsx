import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { MineralRecord } from '../../types/mineral'
import type { Polyhedron, SupercellResult } from '../../lib/crystal'
import type { Supercell } from '../../lib/renderBudget'
import { useStore, type DisplaySettings } from '../../state/store'
import { Atoms, SelectionShell } from './Atoms'
import { Bonds } from './Bonds'
import { Polyhedra } from './Polyhedra'
import { CrystalAxes, UnitCellBox } from './CellFrame'
import { AtomLabels, DriftParticles } from './Decor'

export const BACKGROUNDS: Record<DisplaySettings['background'], string> = {
  space: '#070b14',
  graphite: '#101318',
  blueprint: '#0a1a2f',
}

function CameraRig({ radius }: { radius: number }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null
  const viewCmd = useStore((s) => s.viewCmd)
  const lastSeq = useRef(0)
  const prevRadius = useRef(0)

  useEffect(() => {
    const d = radius * 2.35 + 4
    camera.position.set(d * 0.68, d * 0.45, d * 0.72)
    if (controls) {
      controls.target.set(0, 0, 0)
      controls.update()
    }
    prevRadius.current = radius
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (viewCmd.seq === lastSeq.current) return
    lastSeq.current = viewCmd.seq
    if (viewCmd.type === 'reset') {
      const d = radius * 2.35 + 4
      camera.position.set(d * 0.68, d * 0.45, d * 0.72)
      if (controls) {
        controls.target.set(0, 0, 0)
        controls.update()
      }
    } else {
      const factor = viewCmd.type === 'zoom-in' ? 0.78 : 1.28
      const target = controls ? controls.target : new THREE.Vector3()
      const v = camera.position.clone().sub(target)
      const len = THREE.MathUtils.clamp(v.length() * factor, 2.6, 120)
      camera.position.copy(target).add(v.normalize().multiplyScalar(len))
      controls?.update()
    }
  }, [viewCmd, radius, camera, controls])

  useEffect(() => {
    if (prevRadius.current > 0 && prevRadius.current !== radius) {
      const ratio = radius / prevRadius.current
      const target = controls ? controls.target : new THREE.Vector3()
      const v = camera.position.clone().sub(target).multiplyScalar(ratio)
      camera.position.copy(target).add(v)
      controls?.update()
    }
    prevRadius.current = radius
  }, [radius, camera, controls])

  return null
}

export function Scene({
  mineral,
  data,
  supercell,
  polyhedra,
  settings,
  selectedKey,
  onSelect,
}: {
  mineral: MineralRecord
  data: SupercellResult
  supercell: Supercell
  polyhedra: Polyhedron[]
  settings: DisplaySettings
  selectedKey: number | null
  onSelect: (key: number | null) => void
}) {
  const bg = BACKGROUNDS[settings.background]
  const selectedAtom = useMemo(
    () => data.atoms.find((a) => a.key === selectedKey) ?? null,
    [data, selectedKey],
  )
  const particleCount = settings.quality === 'low' ? 0 : settings.quality === 'medium' ? 240 : 420
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const { gl } = useThree()
  useEffect(() => {
    gl.setClearColor(bg)
  }, [gl, bg])

  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, data.radius * 2.4 + 8, data.radius * 5.5 + 34]} />
      <ambientLight intensity={0.4} />
      <directionalLight position={[8, 14, 6]} intensity={1.7} color="#eaf2ff" />
      <directionalLight position={[-12, -3, -9]} intensity={0.55} color="#7dd3fc" />
      <pointLight position={[0, -10, 6]} intensity={12} color="#c084fc" distance={40} decay={1.6} />
      <Environment frames={1} resolution={128}>
        <Lightformer intensity={1.9} position={[0, 6, -9]} scale={[11, 11, 1]} />
        <Lightformer intensity={1.1} color="#7dd3fc" position={[-6, 1, -1]} rotation-y={Math.PI / 2} scale={[12, 3, 1]} />
        <Lightformer intensity={0.9} color="#c084fc" position={[6, -2, 1]} rotation-y={-Math.PI / 2} scale={[12, 3, 1]} />
        <Lightformer intensity={0.5} color="#f5b84c" position={[0, -8, 4]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>

      <group position={[-data.center[0], -data.center[1], -data.center[2]]}>
        {settings.showAtoms && (
          <Atoms atoms={data.atoms} settings={settings} selectedKey={selectedKey} onSelect={onSelect} />
        )}
        {settings.showBonds && (
          <Bonds
            atoms={data.atoms}
            bonds={data.bonds}
            radius={settings.bondRadius}
            palette={settings.palette}
            quality={settings.quality}
          />
        )}
        {settings.showPolyhedra && <Polyhedra polyhedra={polyhedra} palette={settings.palette} />}
        {settings.showCell && <UnitCellBox lattice={mineral.structure.lattice} n={supercell} />}
        {settings.showAxes && <CrystalAxes lattice={mineral.structure.lattice} n={supercell} />}
        {settings.showLabels && <AtomLabels atoms={data.atoms} settings={settings} />}
        {selectedAtom && settings.showAtoms && (
          <SelectionShell atom={selectedAtom} settings={settings} accent={mineral.accent} />
        )}
      </group>

      <DriftParticles count={particleCount} radius={data.radius} animate={!reducedMotion} />
      {settings.showGrid && (
        <Grid
          position={[0, -data.radius - 1.4, 0]}
          infiniteGrid
          cellSize={1}
          sectionSize={5}
          cellThickness={0.6}
          sectionThickness={1.1}
          cellColor="#1e2a45"
          sectionColor="#2d4a6f"
          fadeDistance={data.radius * 6 + 20}
          fadeStrength={1.6}
        />
      )}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.85}
        zoomSpeed={0.9}
        panSpeed={0.8}
        minDistance={2.6}
        maxDistance={110}
        autoRotate={settings.autoRotate}
        autoRotateSpeed={settings.rotateSpeed * 2}
      />
      <CameraRig radius={data.radius} />

      {settings.bloom && settings.quality !== 'low' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.5} luminanceThreshold={0.82} luminanceSmoothing={0.25} />
          <Vignette offset={0.18} darkness={0.62} />
        </EffectComposer>
      )}
    </>
  )
}

export function canvasDpr(settings: DisplaySettings): [number, number] {
  return settings.quality === 'low' ? [1, 1.25] : settings.quality === 'medium' ? [1, 1.75] : [1, 2]
}