import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Instance, Instances } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import type { DisplayAtom } from '../../lib/crystal'
import { elementColor, elementInfo } from '../../lib/chemistry'
import { ATOM_INSTANCE_BUDGET } from '../../lib/renderBudget'
import type { DisplaySettings } from '../../state/store'

const BG = new THREE.Color('#0a0f1e')

export function atomRadius(a: DisplayAtom, settings: DisplaySettings): number {
  const info = elementInfo(a.element)
  const base = settings.mode === 'spacefill' ? info.vdwRadius : info.covalentRadius
  return base * settings.atomScale
}

export function Atoms({
  atoms,
  settings,
  selectedKey,
  onSelect,
}: {
  atoms: DisplayAtom[]
  settings: DisplaySettings
  selectedKey: number | null
  onSelect: (key: number | null) => void
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const segments = settings.quality === 'low' ? 14 : settings.quality === 'medium' ? 22 : 30

  useEffect(() => {
    document.body.style.cursor = hovered !== null ? 'pointer' : 'auto'
    return () => {
      document.body.style.cursor = 'auto'
    }
  }, [hovered])

  const colors = useMemo(() => {
    const map = new Map<string, THREE.Color>()
    for (const a of atoms) {
      const key = `${a.element}|${a.boundary}`
      if (!map.has(key)) {
        const c = new THREE.Color(elementColor(a.element, settings.palette))
        if (a.boundary) c.lerp(BG, 0.45)
        map.set(key, c)
      }
    }
    return map
  }, [atoms, settings.palette])

  return (
    <Instances limit={ATOM_INSTANCE_BUDGET} range={atoms.length} frustumCulled={false}>
      <sphereGeometry args={[1, segments, segments]} />
      <meshStandardMaterial roughness={0.28} metalness={0.06} envMapIntensity={0.85} />
      {atoms.map((a) => {
        const r = atomRadius(a, settings) * (hovered === a.key ? 1.14 : 1)
        return (
          <Instance
            key={a.key}
            position={a.cart}
            scale={r}
            color={colors.get(`${a.element}|${a.boundary}`)}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation()
              onSelect(a.key === selectedKey ? null : a.key)
            }}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation()
              setHovered(a.key)
            }}
            onPointerOut={() => setHovered((h) => (h === a.key ? null : h))}
          />
        )
      })}
    </Instances>
  )
}

export function SelectionShell({
  atom,
  settings,
  accent,
}: {
  atom: DisplayAtom
  settings: DisplaySettings
  accent: string
}) {
  const ref = useRef<THREE.Mesh>(null)
  const base = atomRadius(atom, settings)
  useFramePulse(ref, base)
  return (
    <mesh ref={ref} position={atom.cart} renderOrder={3}>
      <sphereGeometry args={[1, 18, 18]} />
      <meshBasicMaterial color={accent} wireframe transparent opacity={0.5} depthWrite={false} />
    </mesh>
  )
}

function useFramePulse(ref: React.RefObject<THREE.Mesh | null>, base: number) {
  useFrame(({ clock }) => {
    if (ref.current) {
      const s = base * (1.5 + Math.sin(clock.elapsedTime * 3.2) * 0.07)
      ref.current.scale.setScalar(s)
    }
  })
}