/** Draws an organ from its supplied GLB with disease effects, movement, layers, exploded view and section cut. */
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { DiseaseFx, ModelSource, V3 } from '../types'
import { useOrgan } from './assets'
import { createUniforms, MAX_LESIONS, tissueMaterial } from './tissue'

export interface Dynamics { beat: number; atria: number; breath: number }
interface Props {
  source: Extract<ModelSource, { type: 'glb' | 'body' }>
  fx?: DiseaseFx
  severity?: number
  /** Heartbeat and breathing amounts, written by the owner every frame. */
  dynamics?: RefObject<Dynamics>
  hidden?: string[]
  explode?: number
  opacity?: number
  clip?: THREE.Plane[] | null
  focus?: { at: V3; r: number } | null
  /** Per-part offset, for example a removed appendix. */
  offsets?: RefObject<Record<string, THREE.Vector3>>
  onPick?: (point: THREE.Vector3, part: string) => void
}
const noClip = null

export function OrganModel({ source, fx, severity = 1, dynamics, hidden, explode = 0, opacity = 1, clip = noClip, focus, offsets, onPick }: Props) {
  const data = useOrgan(source)
  const uniforms = useMemo(createUniforms, [])
  const refs = useRef<Record<string, THREE.Mesh | null>>({})
  const seen = fx?.opacity !== undefined ? 1 - (1 - fx.opacity) * Math.min(1, severity * 4) : 1
  const alpha = Math.round(opacity * seen * 50) / 50
  const materials = useMemo(
    () => data.parts.map((p) => tissueMaterial(p.material, uniforms, { toOrgan: p.matrix, altered: !fx?.nodes || fx.nodes.includes(p.name), clip, opacity: p.context ? alpha * 0.45 : alpha })),
    [data, uniforms, clip, alpha, fx]
  )
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])

  useEffect(() => {
    const u = uniforms
    for (let i = 0; i < MAX_LESIONS; i++) {
      const l = fx?.lesions?.[i]
      const grow = 0.35 + 0.65 * severity
      u.uLesion.value[i].set(...(l?.at ?? [0, 0, 0]), l ? l.r * grow : 0.001)
      const c = new THREE.Color(l?.color ?? '#000').convertSRGBToLinear().convertLinearToSRGB()
      u.uLesionColor.value[i].set(c.r, c.g, c.b, l ? (l.strength ?? 0.85) * Math.min(1, severity * 1.35) : 0)
      u.uLesionShape.value[i].set((l?.bulge ?? 0) * severity, l?.noise ?? 0.4, l?.pulse ?? 0)
    }
    const t = new THREE.Color(fx?.tint?.color ?? '#fff')
    u.uTint.value.set(t.r, t.g, t.b, (fx?.tint?.amount ?? 0) * severity)
    u.uMottle.value = fx?.tint?.mottle ?? 0
    u.uSwell.value = (fx?.swell ?? 0) * severity
    u.uBump.value = (fx?.bump ?? 0) * severity
  }, [fx, severity, uniforms])
  useEffect(() => { uniforms.uFocus.value.set(...(focus?.at ?? [0, 0, 0]), focus?.r ?? 0) }, [focus?.at?.join(), focus?.r, uniforms])

  useFrame(({ clock }, dt) => {
    uniforms.uTime.value = clock.elapsedTime
    if (dynamics?.current) { uniforms.uBeat.value = dynamics.current.beat; uniforms.uAtria.value = dynamics.current.atria; uniforms.uBreath.value = dynamics.current.breath }
    const k = 1 - Math.exp(-dt * 7)
    for (const p of data.parts) {
      const g = refs.current[p.name]?.parent
      if (!g) continue
      const o = offsets?.current?.[p.name]
      const f = data.parts.length > 1 ? explode * 0.85 : 0
      g.position.lerp(tmp.copy(p.center).multiplyScalar(f).add(o ?? zero), o ? 1 : k)
    }
  })
  return (
    <>
      {data.parts.map((p, i) => (
        <group key={p.name} visible={!hidden?.includes(p.name)}>
          <mesh ref={(m) => { refs.current[p.name] = m }} geometry={p.geometry} material={materials[i]} matrix={p.matrix} matrixAutoUpdate={false} renderOrder={p.context ? 3 : alpha < 1 ? 2 : 0}
            onClick={onPick && !p.context && !hidden?.includes(p.name) ? (e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); onPick(e.object.parent!.parent!.worldToLocal(e.point.clone()), p.name) } : undefined} />
        </group>
      ))}
    </>
  )
}
const tmp = new THREE.Vector3(), zero = new THREE.Vector3()
