import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import type { Polyhedron } from '../../lib/crystal'
import { elementColor, type PaletteId } from '../../lib/chemistry'

function PolyhedronMesh({ p, palette }: { p: Polyhedron; palette: PaletteId }) {
  const color = elementColor(p.element, palette)
  const geo = useMemo(
    () => new ConvexGeometry(p.vertices.map((v) => new THREE.Vector3(v[0], v[1], v[2]))),
    [p],
  )
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, 1), [geo])
  useEffect(
    () => () => {
      geo.dispose()
      edges.dispose()
    },
    [geo, edges],
  )
  const edgeColor = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45), [color])
  return (
    <group>
      <mesh geometry={geo} renderOrder={2}>
        <meshPhysicalMaterial
          color={color}
          transparent
          opacity={0.78}
          roughness={0.32}
          metalness={0}
          flatShading
          side={THREE.DoubleSide}
          depthWrite={false}
          envMapIntensity={0.7}
        />
      </mesh>
      <lineSegments geometry={edges} renderOrder={3}>
        <lineBasicMaterial color={edgeColor} transparent opacity={0.85} />
      </lineSegments>
    </group>
  )
}

export function Polyhedra({ polyhedra, palette }: { polyhedra: Polyhedron[]; palette: PaletteId }) {
  return (
    <group>
      {polyhedra.map((p) => (
        <PolyhedronMesh key={p.centerKey} p={p} palette={palette} />
      ))}
    </group>
  )
}