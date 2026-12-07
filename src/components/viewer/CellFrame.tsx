import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Lattice } from '../../types/mineral'
import { latticeVectors, type Vec3 } from '../../lib/crystal'

function edgePairs(v: [Vec3, Vec3, Vec3], n: [number, number, number]): Float32Array {
  const A: Vec3 = [v[0][0] * n[0], v[0][1] * n[0], v[0][2] * n[0]]
  const B: Vec3 = [v[1][0] * n[1], v[1][1] * n[1], v[1][2] * n[1]]
  const C: Vec3 = [v[2][0] * n[2], v[2][1] * n[2], v[2][2] * n[2]]
  const add = (p: Vec3, q: Vec3): Vec3 => [p[0] + q[0], p[1] + q[1], p[2] + q[2]]
  const corners: Vec3[] = [
    [0, 0, 0],
    A,
    B,
    C,
    add(A, B),
    add(A, C),
    add(B, C),
    add(add(A, B), C),
  ]
  const idx: [number, number][] = [
    [0, 1], [0, 2], [0, 3],
    [1, 4], [1, 5],
    [2, 4], [2, 6],
    [3, 5], [3, 6],
    [4, 7], [5, 7], [6, 7],
  ]
  const arr = new Float32Array(idx.length * 6)
  idx.forEach(([i, j], k) => {
    arr.set(corners[i], k * 6)
    arr.set(corners[j], k * 6 + 3)
  })
  return arr
}

export function UnitCellBox({
  lattice,
  n,
}: {
  lattice: Lattice
  n: [number, number, number]
}) {
  const positions = useMemo(() => edgePairs(latticeVectors(lattice), n), [lattice, n])
  return (
    <lineSegments frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#7dd3fc" transparent opacity={0.4} />
    </lineSegments>
  )
}

const AXIS_COLORS = { a: '#f87171', b: '#4ade80', c: '#60a5fa' }

function makeAxisTexture(text: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  ctx.font = '600 92px "IBM Plex Mono", ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 12
  ctx.strokeStyle = 'rgba(5,8,16,0.92)'
  ctx.strokeText(text, 64, 68)
  ctx.fillStyle = color
  ctx.fillText(text, 64, 68)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

function AxisArrow({ vec, color, label }: { vec: Vec3; color: string; label: string }) {
  const { pos, quat, len } = useMemo(() => {
    const dir = new THREE.Vector3(vec[0], vec[1], vec[2])
    const len = dir.length()
    dir.normalize()
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    return { pos: dir, quat, len }
  }, [vec])
  const texture = useMemo(() => makeAxisTexture(label, color), [label, color])
  useEffect(() => () => texture.dispose(), [texture])
  const shaft = Math.max(0.2, len - 0.5)
  const shaftPos: Vec3 = [pos.x * shaft * 0.5, pos.y * shaft * 0.5, pos.z * shaft * 0.5]
  const tipPos: Vec3 = [pos.x * (len - 0.24), pos.y * (len - 0.24), pos.z * (len - 0.24)]
  const labelPos: Vec3 = [pos.x * (len + 0.45), pos.y * (len + 0.45), pos.z * (len + 0.45)]
  return (
    <group>
      <mesh position={shaftPos} quaternion={quat}>
        <cylinderGeometry args={[0.028, 0.028, shaft, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={tipPos} quaternion={quat}>
        <coneGeometry args={[0.11, 0.42, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <sprite position={labelPos} scale={[0.72, 0.72, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} sizeAttenuation />
      </sprite>
    </group>
  )
}

export function CrystalAxes({
  lattice,
  n,
}: {
  lattice: Lattice
  n: [number, number, number]
}) {
  const v = useMemo(() => latticeVectors(lattice), [lattice])
  const scale = 1.12
  const va: Vec3 = [v[0][0] * n[0] * scale, v[0][1] * n[0] * scale, v[0][2] * n[0] * scale]
  const vb: Vec3 = [v[1][0] * n[1] * scale, v[1][1] * n[1] * scale, v[1][2] * n[1] * scale]
  const vc: Vec3 = [v[2][0] * n[2] * scale, v[2][1] * n[2] * scale, v[2][2] * n[2] * scale]
  return (
    <group>
      <AxisArrow vec={va} color={AXIS_COLORS.a} label="a" />
      <AxisArrow vec={vb} color={AXIS_COLORS.b} label="b" />
      <AxisArrow vec={vc} color={AXIS_COLORS.c} label="c" />
    </group>
  )
}