import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { DisplayAtom } from '../../lib/crystal'
import { elementColor, type PaletteId } from '../../lib/chemistry'
import { atomRadius } from './Atoms'
import type { DisplaySettings } from '../../state/store'

function makeLabelTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 64
  const ctx = c.getContext('2d')!
  ctx.font = '600 42px "IBM Plex Mono", ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 9
  ctx.strokeStyle = 'rgba(5,8,16,0.92)'
  ctx.strokeText(text, 64, 34)
  ctx.fillStyle = color
  ctx.fillText(text, 64, 34)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

export function AtomLabels({
  atoms,
  settings,
}: {
  atoms: DisplayAtom[]
  settings: DisplaySettings
}) {
  const textures = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>()
    for (const a of atoms) {
      if (!map.has(a.element)) {
        map.set(a.element, makeLabelTexture(a.element, elementColor(a.element, settings.palette)))
      }
    }
    return map
  }, [atoms, settings.palette])

  useEffect(
    () => () => {
      for (const t of textures.values()) t.dispose()
    },
    [textures],
  )

  const labeled = atoms.filter((a) => !a.boundary)
  return (
    <group>
      {labeled.map((a) => {
        const r = atomRadius(a, settings)
        return (
          <sprite
            key={a.key}
            position={[a.cart[0], a.cart[1] + r + 0.34, a.cart[2]]}
            scale={[0.86, 0.43, 1]}
          >
            <spriteMaterial
              map={textures.get(a.element)}
              transparent
              depthWrite={false}
              sizeAttenuation
            />
          </sprite>
        )
      })}
    </group>
  )
}

export function DriftParticles({
  count,
  radius,
  animate,
}: {
  count: number
  radius: number
  animate: boolean
}) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const r = radius * (1.7 + Math.random() * 2.2)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      arr[i * 3 + 1] = r * Math.cos(phi) * 0.7
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    }
    return arr
  }, [count, radius])

  useEffect(() => {
    let raf = 0
    if (!animate) return
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      if (ref.current) ref.current.rotation.y += dt * 0.016
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [animate])

  if (count === 0) return null
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.075}
        color="#7dd3fc"
        transparent
        opacity={0.4}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}