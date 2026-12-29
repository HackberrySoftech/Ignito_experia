/**
 * Parts of a model built in code. Every part carries the id of the structure it shows, so one viewer can select,
 * hide, cut open and label bacteria, viruses, fungi, parasites and blood cells alike.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { V3 } from '../types'
import { useGeometry } from './parts'

export type ModelView = 'normal' | 'structure' | 'section'
export interface ModelState {
  view: ModelView
  clip: THREE.Plane[] | null
  selected: string | null
  hidden: string[]
  onPick?: (id: string) => void
  /** Label positions by structure id. */
  anchors: Map<string, THREE.Object3D>
}
export const createModel = (s: Partial<ModelState> = {}): ModelState => ({ view: 'normal', clip: null, selected: null, hidden: [], anchors: new Map(), ...s })
export const ModelContext = createContext<ModelState>(createModel())
const PartContext = createContext('')
export const useModelState = () => useContext(ModelContext)
/** True when the inside can be seen. The inside is not drawn otherwise. */
export const useOpen = () => useContext(ModelContext).view !== 'normal'

/** `at` places the label. `inside` parts are drawn only in the structure view and the cross section. */
export function Part({ id, at, inside, children }: { id: string; at?: V3; inside?: boolean; children: ReactNode }) {
  const m = useContext(ModelContext), anchor = useRef<THREE.Group>(null), shown = !m.hidden.includes(id) && !(inside && m.view === 'normal')
  useLayoutEffect(() => {
    const a = anchor.current
    if (!a || !shown) return
    m.anchors.set(id, a)
    return () => { if (m.anchors.get(id) === a) m.anchors.delete(id) }
  }, [id, shown, at?.join(), m.anchors])
  if (!shown) return null
  return (
    <PartContext.Provider value={id}>
      <group onClick={m.onPick ? (e: ThreeEvent<MouseEvent>) => {
        // The removed half of a cross section still catches the ray, so it is ignored here.
        if (e.delta > 4 || m.clip?.some((p) => p.distanceToPoint(e.point) < 0)) return
        e.stopPropagation(); m.onPick!(id)
      } : undefined}>{children}</group>
      {at && <group ref={anchor} position={at} />}
    </PartContext.Provider>
  )
}
/**
 * Material of a part. `shell` layers become see-through in the structure view and are cut in the cross section.
 * Selecting a structure lights it up and fades the others slightly.
 */
export function Mat({ color, opacity = 1, rough = 0.5, shell, cut, flat, side, vertexColors, clearcoat = 0, emissive }: { color?: string; opacity?: number; rough?: number; shell?: boolean; /** Cut in the cross section without becoming see-through. */ cut?: boolean; flat?: boolean; side?: THREE.Side; vertexColors?: boolean; clearcoat?: number; emissive?: string }) {
  const m = useContext(ModelContext), id = useContext(PartContext), on = m.selected === id && id !== ''
  const a = shell && m.view === 'structure' ? Math.min(opacity, on ? 0.45 : 0.2) : opacity, clear = a < 1
  return <meshPhysicalMaterial key={`${clear}${m.clip ? 'c' : ''}`} color={color ?? '#ffffff'} roughness={rough} clearcoat={clearcoat} vertexColors={vertexColors} flatShading={flat} transparent={clear} opacity={a} depthWrite={a > 0.6}
    side={side ?? (shell || clear ? THREE.DoubleSide : THREE.FrontSide)} clippingPlanes={shell || cut ? m.clip : null} emissive={on ? '#0d9488' : emissive ?? '#000000'} emissiveIntensity={on ? 0.55 : emissive ? 0.4 : 0} />
}

/** Many copies of one small shape. */
export function Many({ list, children, shell }: { list: { at: V3; dir?: V3; scale?: number | V3; roll?: number }[]; children: ReactNode; shell?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3()
    list.forEach((q, i) => {
      o.position.set(...q.at)
      o.quaternion.identity()
      if (q.dir) o.quaternion.setFromUnitVectors(up, d.set(...q.dir).normalize())
      if (q.roll) o.rotateY(q.roll)
      if (Array.isArray(q.scale)) o.scale.set(...q.scale); else o.scale.setScalar(q.scale ?? 1)
      o.updateMatrix(); m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [list])
  return list.length ? <instancedMesh key={list.length} ref={ref} args={[undefined, undefined, list.length]} frustumCulled={!shell}>{children}</instancedMesh> : null
}
/** Even points on a unit sphere. */
export const spherePoints = (n: number): V3[] => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r] })
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
export const plus = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

/** Tube along a curve whose radius changes with its length, closed at both ends. */
export function sweep(point: (t: number) => THREE.Vector3, radius: (t: number) => number, n = 80, sides = 24) {
  const pos: number[] = [], idx: number[] = [], pts = Array.from({ length: n + 1 }, (_, i) => point(i / n))
  const nor = new THREE.Vector3(), bin = new THREE.Vector3(), tan = new THREE.Vector3(), prev = new THREE.Vector3()
  for (let i = 0; i <= n; i++) {
    tan.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]).normalize()
    if (i === 0) nor.set(0, 0, 1).addScaledVector(tan, -tan.z).normalize()
    else nor.copy(prev).addScaledVector(tan, -prev.dot(tan)).normalize()
    if (!Number.isFinite(nor.x) || nor.lengthSq() < 0.5) nor.set(1, 0, 0)
    prev.copy(nor); bin.crossVectors(tan, nor)
    const r = Math.max(0, radius(i / n))
    for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(pts[i].x + nor.x * c + bin.x * s, pts[i].y + nor.y * c + bin.y * s, pts[i].z + nor.z * c + bin.z * s) }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  // Both edges of the seam share one normal, so no line shows.
  const nr = g.attributes.normal
  for (let i = 0; i <= n; i++) { const a = i * (sides + 1), b = a + sides, x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l) }
  return g
}
/** Smooth tube through points; `r` may taper from end to end. */
export function Line({ pts, r, r2 = r, sides = 10, n, ...mat }: { pts: V3[]; r: number; r2?: number; sides?: number; n?: number } & Parameters<typeof Mat>[0]) {
  const g = useGeometry(() => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5); return sweep((t) => c.getPoint(t), (t) => (t <= 0 || t >= 1 ? 0 : r + (r2 - r) * t), n ?? Math.max(12, pts.length * 6), sides) }, [JSON.stringify(pts), r, r2])
  return <mesh geometry={g}><Mat {...mat} /></mesh>
}
export function Ball({ at = [0, 0, 0], r, scale, seg = 24, ...mat }: { at?: V3; r: number; scale?: V3; seg?: number } & Parameters<typeof Mat>[0]) {
  return <mesh position={at} scale={scale}><sphereGeometry args={[r, seg, Math.round(seg * 0.75)]} /><Mat {...mat} /></mesh>
}

/**
 * Names beside the model, each joined to its structure by a line, as in a textbook figure. They are laid out on the
 * screen every frame, so they stay readable while the model turns.
 */
export function Callouts({ names, selected, onPick, anchors, always }: { names: Record<string, string>; selected: string | null; onPick?: (id: string) => void; anchors: Map<string, THREE.Object3D>; always: boolean }) {
  const { gl, camera, size } = useThree(), pick = useRef(onPick)
  pick.current = onPick
  const layer = useMemo(() => {
    const box = document.createElement('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    box.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'
    svg.setAttribute('style', 'position:absolute;inset:0;width:100%;height:100%')
    box.append(svg)
    return { box, svg, items: new Map<string, { b: HTMLButtonElement; l: SVGLineElement; d: SVGCircleElement; y: number | null; w: number }>() }
  }, [])
  useEffect(() => { gl.domElement.parentElement?.append(layer.box); return () => layer.box.remove() }, [gl, layer])
  const p = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    const live: { id: string; x: number; y: number }[] = []
    anchors.forEach((o, id) => {
      if (!names[id] || (!always && id !== selected)) return
      o.getWorldPosition(p).project(camera)
      if (p.z < 1) live.push({ id, x: (p.x * 0.5 + 0.5) * size.width, y: (-p.y * 0.5 + 0.5) * size.height })
    })
    for (const [id, it] of layer.items) if (!live.some((q) => q.id === id)) { it.b.remove(); it.l.remove(); it.d.remove(); layer.items.delete(id) }
    // Half of the names go left and half right, by the position of their structures.
    live.sort((a, b) => a.x - b.x)
    const half = Math.ceil(live.length / 2), top = 92, foot = size.height - 74, gap = 27
    for (const side of [0, 1]) {
      const list = (side ? live.slice(half) : live.slice(0, half)).sort((a, b) => a.y - b.y)
      let y = top
      const ys = list.map((q) => { y = Math.max(y, q.y); const at = y; y += gap; return at })
      let limit = foot
      for (let i = ys.length - 1; i >= 0; i--) { ys[i] = Math.min(ys[i], limit); limit = ys[i] - gap }
      const edge = size.width < 560 ? 8 : Math.max(16, size.width / 2 - Math.max(290, size.height * 0.62))
      list.forEach((q, i) => {
        let it = layer.items.get(q.id)
        if (!it) {
          const b = document.createElement('button'), l = document.createElementNS('http://www.w3.org/2000/svg', 'line'), d = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
          b.type = 'button'; b.textContent = names[q.id]
          b.addEventListener('click', () => pick.current?.(q.id))
          d.setAttribute('r', '3')
          layer.svg.append(l, d); layer.box.append(b)
          it = { b, l, d, y: null, w: 0 }
          layer.items.set(q.id, it)
        }
        const on = q.id === selected
        it.b.className = `absolute top-0 left-0 max-w-44 truncate rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shadow-sm ${on ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white/95 text-slate-800 hover:border-primary'}`
        it.b.style.pointerEvents = onPick ? 'auto' : 'none'
        it.w ||= it.b.offsetWidth
        it.y = it.y === null ? ys[i] : it.y + (ys[i] - it.y) * 0.2
        const x = side ? size.width - edge - it.w : edge
        it.b.style.transform = `translate(${x.toFixed(1)}px,${(it.y - 11).toFixed(1)}px)`
        const c = on ? '#0f766e' : '#64748b'
        it.l.setAttribute('x1', String(side ? x : x + it.w)); it.l.setAttribute('y1', it.y.toFixed(1)); it.l.setAttribute('x2', q.x.toFixed(1)); it.l.setAttribute('y2', q.y.toFixed(1))
        it.l.setAttribute('stroke', c); it.l.setAttribute('stroke-width', on ? '1.6' : '1'); it.l.setAttribute('stroke-opacity', on ? '1' : '0.6')
        it.d.setAttribute('cx', q.x.toFixed(1)); it.d.setAttribute('cy', q.y.toFixed(1)); it.d.setAttribute('fill', c)
      })
    }
  })
  return null
}
