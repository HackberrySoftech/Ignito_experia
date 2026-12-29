/** Shared scene parts: structure markers, particles in tubes, disease objects and small helpers. */
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Prop, V3 } from '../types'
import { Label } from './labels'

export const v3 = (a: V3) => new THREE.Vector3(...a)
export const curveOf = (pts: V3[], closed = false) => new THREE.CatmullRomCurve3(pts.map(v3), closed, 'catmullrom', 0.5)
/** Repeatable random numbers, so models look the same on every visit. */
export function seeded(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 } }

/** Numbered dot on a structure. It fades out when its surface faces away from the camera. */
export function Marker({ at, normal, label, active, onClick, tone = 'teal', always }: { at: V3; normal?: V3; label: string; active?: boolean; onClick?: () => void; tone?: 'teal' | 'red' | 'amber'; always?: boolean }) {
  const el = useRef<HTMLButtonElement>(null), g = useRef<THREE.Group>(null)
  const { camera } = useThree()
  const n = useMemo(() => (normal ? v3(normal) : null), [normal?.join()])
  const a = useMemo(() => new THREE.Vector3(), []), b = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (!el.current || !g.current || !n) return
    g.current.getWorldPosition(a)
    b.copy(n).transformDirection(g.current.matrixWorld)
    const front = b.dot(a.subVectors(camera.position, a).normalize()) > -0.05
    el.current.style.opacity = front ? '1' : '0'
    el.current.style.pointerEvents = front && onClick ? 'auto' : 'none'
  })
  const color = { teal: 'bg-teal-400', red: 'bg-rose-500', amber: 'bg-amber-400' }[tone]
  return (
    <group ref={g} position={at}>
      <Label order={active ? 2 : 1}>
        <button ref={el} type='button' aria-label={label} onClick={(e) => { e.stopPropagation(); onClick?.() }}
          className='group relative grid h-6 w-6 place-items-center transition-opacity duration-200' style={{ pointerEvents: onClick ? 'auto' : 'none' }}>
          <span className={`h-2.5 w-2.5 rounded-full ring-2 ring-white/90 transition-transform group-hover:scale-125 ${color} ${active ? 'scale-150' : ''}`} />
          <span className={`pointer-events-none absolute left-5 rounded bg-slate-950/85 px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-white ${active || always ? '' : 'hidden group-hover:block'}`}>{label}</span>
        </button>
      </Label>
    </group>
  )
}
export function Tag({ at, children, className = '' }: { at: V3; children: ReactNode; className?: string }) {
  return <Label position={at}><div className={`rounded bg-slate-950/75 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white ${className}`}>{children}</div></Label>
}

/** Geometry made in code is released when it is replaced or unmounted. */
export function useGeometry<T extends THREE.BufferGeometry>(make: () => T, deps: unknown[]): T {
  const g = useMemo(make, deps)
  useEffect(() => () => g.dispose(), [g])
  return g
}
export function Tube({ pts, r = 0.04, color, opacity = 1, closed, rough = 0.45, segments = 80, emissive }: { pts: V3[]; r?: number; color: string; opacity?: number; closed?: boolean; rough?: number; segments?: number; emissive?: string }) {
  const g = useGeometry(() => new THREE.TubeGeometry(curveOf(pts, closed), segments, r, 14, !!closed), [JSON.stringify(pts), r, closed])
  return <mesh geometry={g} renderOrder={opacity < 1 ? 2 : 0}><meshStandardMaterial color={color} roughness={rough} transparent={opacity < 1} opacity={opacity} depthWrite={opacity > 0.6} emissive={emissive ?? '#000'} emissiveIntensity={emissive ? 0.6 : 0} side={opacity < 1 ? THREE.DoubleSide : THREE.FrontSide} /></mesh>
}

/** Red blood cell: a biconcave disc about 1 unit wide. */
export const redCellGeometry = (() => {
  let g: THREE.BufferGeometry | null = null
  return () => {
    if (!g) {
      const pts: THREE.Vector2[] = []
      for (let i = 0; i <= 14; i++) { const x = i / 14; pts.push(new THREE.Vector2(x * 0.5, 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.21 + 1.0 * x * x - 0.56 * x ** 4) * 0.62)) }
      g = new THREE.LatheGeometry([...pts.map((p) => new THREE.Vector2(p.x, -p.y)), ...pts.slice(0, -1).reverse()], 20)
      g.computeVertexNormals()
    }
    return g
  }
})()

/**
 * Particles that run along curves. `speed()` is read every frame, in tube lengths per second.
 * `colorAt(t, lane)` can change the colour along the way, for example as blood gives up oxygen.
 */
export function Flow({ curves, count = 60, size = 0.05, spread = 0.03, speed, colorAt, shape = 'cell', opacity = 1, visible }: {
  curves: THREE.Curve<THREE.Vector3>[]; count?: number; size?: number; spread?: number | ((t: number) => number); speed: (lane: number) => number
  colorAt: (t: number, lane: number) => string; shape?: 'cell' | 'dot'; opacity?: number; visible?: (i: number, t: number, lane: number) => boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => { const r = seeded(count * 7 + 3); return Array.from({ length: count }, (_, i) => ({ lane: i % curves.length, t: r(), a: r() * Math.PI * 2, d: Math.sqrt(r()), spin: r() * 6, k: 0.8 + r() * 0.4 })) }, [count, curves.length])
  const o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []), p = useMemo(() => new THREE.Vector3(), [])
  const dot = useGeometry(() => new THREE.SphereGeometry(0.5, 10, 8), [])
  useFrame(({ clock }, dt) => {
    const m = ref.current
    if (!m) return
    items.forEach((q, i) => {
      q.t = (((q.t + Math.min(dt, 0.05) * speed(q.lane) * q.k) % 1) + 1) % 1
      const curve = curves[q.lane]
      curve.getPointAt(q.t, p)
      const s = (typeof spread === 'function' ? spread(q.t) : spread) * q.d
      o.position.set(p.x + Math.cos(q.a) * s, p.y + Math.sin(q.a) * s, p.z + Math.sin(q.a * 2.3) * s)
      o.rotation.set(q.spin + clock.elapsedTime * 0.9, q.spin * 2, q.a)
      o.scale.setScalar(visible && !visible(i, q.t, q.lane) ? 0 : size * (shape === 'dot' ? 1 : 1.25))
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(colorAt(q.t, q.lane)))
    })
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} geometry={shape === 'cell' ? redCellGeometry() : dot} frustumCulled={false}>
      <meshStandardMaterial roughness={0.4} transparent={opacity < 1} opacity={opacity} />
    </instancedMesh>
  )
}

export function lumpy(r: number, amount: number, seed = 1, detail = 4) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().normalize()
    const h = Math.sin(n.x * 5 + seed) * Math.sin(n.y * 6 + seed * 2) * Math.sin(n.z * 5.5 + seed * 3) + 0.5 * Math.sin(n.x * 11 + seed * 5) * Math.sin(n.y * 12) * Math.sin(n.z * 10 + seed)
    v.multiplyScalar(1 + amount * h)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  // Shared corners give one smooth surface instead of separate facets.
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  const smooth = mergeVertices(g, 1e-4 * r)
  g.dispose(); smooth.computeVertexNormals()
  return smooth as THREE.BufferGeometry
}
function Stones({ p, s }: { p: Extract<Prop, { kind: 'stones' }>; s: number }) {
  const g = useGeometry(() => lumpy(1, 0.16, p.count, 2), [])
  const list = useMemo(() => { const r = seeded(p.count * 31 + 5); return Array.from({ length: p.count }, () => ({ at: [p.at[0] + (r() - 0.5) * 2 * p.spread, p.at[1] + (r() - 0.6) * 1.3 * p.spread, p.at[2] + (r() - 0.5) * 2 * p.spread] as V3, k: 0.65 + r() * 0.6, a: r() * 6 })) }, [p])
  const shown = Math.ceil(p.count * s)
  return <>{list.slice(0, shown).map((q, i) => <mesh key={i} geometry={g} position={q.at} rotation={[q.a, q.a * 2, 0]} scale={p.size * q.k * (0.5 + 0.5 * s)}><meshStandardMaterial color={p.color} roughness={0.75} /></mesh>)}</>
}
function Mass({ p, s, fade }: { p: Extract<Prop, { kind: 'mass' }>; s: number; fade: boolean }) {
  const g = useGeometry(() => lumpy(1, 0.22, 3), []), ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => ref.current?.scale.setScalar(p.r * (fade ? 1 : 0.25 + 0.75 * s) * (1 + 0.02 * Math.sin(clock.elapsedTime * 2.2))))
  const k = fade ? 1 - 0.85 * s : 1
  return <mesh ref={ref} geometry={g} position={p.at}><meshStandardMaterial color={p.color} roughness={0.5} emissive={fade ? p.color : '#000'} emissiveIntensity={fade ? 1.6 * k : 0} transparent={fade} opacity={0.25 + 0.75 * k} /></mesh>
}
function Infiltrate({ p, s }: { p: Extract<Prop, { kind: 'infiltrate' }>; s: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), [])
  const list = useMemo(() => { const r = seeded(p.count + 11); return Array.from({ length: p.count }, () => ({ x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 0.6 - 0.3, a: r() * 6, k: 0.6 + r() })) }, [p])
  useFrame(({ clock }) => {
    list.forEach((q, i) => {
      const on = i < p.count * s && q.x * q.x + q.y * q.y < 1
      o.position.set(p.at[0] + q.x * p.r * 0.72 + 0.02 * Math.sin(clock.elapsedTime + q.a), p.at[1] + q.y * p.r * 0.72 + 0.02 * Math.cos(clock.elapsedTime * 0.8 + q.a), p.at[2] + q.z * p.r)
      o.rotation.set(q.a, clock.elapsedTime * 0.4 + q.a, 0)
      o.scale.set(0.014 * q.k, 0.03 * q.k, 0.014 * q.k).multiplyScalar(on ? 1 : 0)
      o.updateMatrix(); ref.current?.setMatrixAt(i, o.matrix)
    })
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[undefined, undefined, p.count]} frustumCulled={false}><capsuleGeometry args={[1, 1.4, 3, 8]} /><meshStandardMaterial color={p.color} roughness={0.5} /></instancedMesh>
}
const REFLUX = curveOf([[0.05, 0.2, 0], [-0.25, 0.42, -0.1], [-0.38, 0.56, -0.13], [-0.42, 0.8, -0.16], [-0.42, 1.15, -0.18]])
function Reflux({ s }: { s: number }) {
  return (
    <group>
      <Tube pts={[[-0.35, 0.5, -0.13], [-0.42, 0.75, -0.16], [-0.42, 1.2, -0.18]]} r={0.1} color='#e0a08e' opacity={0.38} />
      <Flow curves={[REFLUX]} count={70} size={0.055} spread={0.06} shape='dot' speed={() => 0.28} colorAt={() => '#e2342b'} visible={(i, t) => i < 70 * s && t < 0.35 + 0.65 * s} />
    </group>
  )
}
export function DiseaseProps({ list, severity, fade }: { list?: Prop[]; severity: number; fade?: boolean }) {
  if (!list || severity <= 0.02) return null
  return <>{list.map((p, i) => p.kind === 'stones' ? <Stones key={i} p={p} s={severity} /> : p.kind === 'mass' ? <Mass key={i} p={p} s={severity} fade={!!fade} /> : p.kind === 'infiltrate' ? <Infiltrate key={i} p={p} s={severity} /> : <Reflux key={i} s={severity} />)}</>
}
