import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useBio } from '../store'

/** World-space cutting plane for a specimen centred at `offset`, driven by the viewer bar. `scale` is the specimen's half size. */
export function useSection(offset: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): THREE.Plane[] | null {
  const { on, axis, pos } = useBio((s) => s.section)
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), [])
  const planes = useMemo(() => [plane], [plane])
  useEffect(() => {
    const i = 'xyz'.indexOf(axis)
    plane.normal.set(axis === 'x' ? -1 : 0, axis === 'y' ? -1 : 0, axis === 'z' ? -1 : 0)
    plane.constant = offset[i] + pos * scale[i]
  }, [axis, pos, on, offset.join(), scale.join(), plane])
  return on ? planes : null
}
