import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { Bond, DisplayAtom } from '../../lib/crystal'
import { elementColor, type PaletteId } from '../../lib/chemistry'

const BG = new THREE.Color('#0a0f1e')
const UP = new THREE.Vector3(0, 1, 0)

export function Bonds({
  atoms,
  bonds,
  radius,
  palette,
  quality,
}: {
  atoms: DisplayAtom[]
  bonds: Bond[]
  radius: number
  palette: PaletteId
  quality: 'low' | 'medium' | 'high'
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const segments = quality === 'low' ? 6 : quality === 'medium' ? 8 : 12
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, segments, 1), [segments])
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05, envMapIntensity: 0.6 }),
    [],
  )
  useEffect(() => () => {
    geo.dispose()
    mat.dispose()
  }, [geo, mat])

  const count = Math.max(1, bonds.length * 2)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const dir = new THREE.Vector3()
    const pos = new THREE.Vector3()
    const scl = new THREE.Vector3()
    const col = new THREE.Color()

    const colorFor = (a: DisplayAtom) => {
      col.set(elementColor(a.element, palette))
      if (a.boundary) col.lerp(BG, 0.45)
      col.multiplyScalar(0.82)
      return col
    }

    bonds.forEach((b, i) => {
      const A = atoms[b.a]
      const B = atoms[b.b]
      dir.set(B.cart[0] - A.cart[0], B.cart[1] - A.cart[1], B.cart[2] - A.cart[2])
      const len = dir.length()
      if (len < 1e-6) return
      dir.normalize()
      q.setFromUnitVectors(UP, dir)
      scl.set(radius, len / 2, radius)

      pos.set(A.cart[0] + dir.x * len * 0.25, A.cart[1] + dir.y * len * 0.25, A.cart[2] + dir.z * len * 0.25)
      m.compose(pos, q, scl)
      mesh.setMatrixAt(i * 2, m)
      mesh.setColorAt(i * 2, colorFor(A))

      pos.set(A.cart[0] + dir.x * len * 0.75, A.cart[1] + dir.y * len * 0.75, A.cart[2] + dir.z * len * 0.75)
      m.compose(pos, q, scl)
      mesh.setMatrixAt(i * 2 + 1, m)
      mesh.setColorAt(i * 2 + 1, colorFor(B))
    })
    mesh.count = bonds.length * 2
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [atoms, bonds, radius, palette, count])

  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />
}