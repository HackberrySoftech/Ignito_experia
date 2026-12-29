/** Picking up instruments: drag one from the tray onto a structure, or select it and click the structure. */
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { Thumb } from '../components/Thumb'
import { Tool } from '../instruments/models'
import { useBio } from '../store'
import type { V3 } from '../types'
import { Marker, v3 } from './parts'

export interface Target { name: string; at: V3; normal?: V3 }
/** Pointer state while an instrument is dragged; read every frame by the scene. */
export const drag: { id: string | null; x: number; y: number; dropped: boolean } = { id: null, x: 0, y: 0, dropped: false }

export function ToolTray({ tools, disabled, hint }: { tools: { id: string; name: string }[]; disabled?: boolean; hint?: string }) {
  const tool = useBio((s) => s.tool), set = useBio((s) => s.set)
  const start = (id: string) => (e: React.PointerEvent) => {
    if (disabled || e.button !== 0) return
    e.preventDefault()
    set({ tool: id })
    const sx = e.clientX, sy = e.clientY
    const move = (m: PointerEvent) => { if (drag.id || Math.hypot(m.clientX - sx, m.clientY - sy) > 8) { drag.id = id; drag.dropped = false; drag.x = m.clientX; drag.y = m.clientY } }
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); if (drag.id) drag.dropped = true }
    const cancel = () => { drag.id = null; up() }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel)
  }
  return (
    <div className='pointer-events-auto max-w-full rounded-xl border border-slate-200 bg-white/92 p-2 shadow-sm backdrop-blur'>
      <div className='flex gap-1.5 overflow-x-auto pb-0.5' role='toolbar' aria-label='Instrument tray'>
        {tools.map((t) => (
          <button key={t.id} type='button' disabled={disabled} aria-pressed={tool === t.id} onPointerDown={start(t.id)} onClick={() => set({ tool: t.id })} style={{ touchAction: 'none' }}
            className={`flex w-[84px] shrink-0 cursor-grab flex-col items-center rounded-lg border px-1 pt-1 pb-1.5 transition active:cursor-grabbing disabled:opacity-50 ${tool === t.id ? 'border-primary bg-red-50' : 'border-transparent bg-slate-50 hover:bg-slate-100'}`}>
            <Thumb k={`tool:${t.id}`} alt={t.name} className='h-12 w-12' />
            <span className='mt-0.5 line-clamp-2 min-h-7 text-center text-[11px] leading-tight text-slate-800'>{t.name}</span>
          </button>
        ))}
      </div>
      <p className='mt-1 text-center text-[11px] text-slate-500'>{hint ?? 'Drag onto a marked structure, or select an item and click the structure.'}</p>
    </div>
  )
}

/**
 * Drop targets, the dragged instrument, and the instrument at work.
 * `working` keeps a tool at a target and moves it while a step runs.
 */
export function ToolField({ targets, onUse, working, scale = 0.62, enabled = true }: { targets: Target[]; onUse: (tool: string, target: string) => void; working?: { tool: string; at: V3; tilt?: V3; motion?: 'press' | 'saw' | 'turn' | 'still'; fill?: number } | null; scale?: number; enabled?: boolean }) {
  const tool = useBio((s) => s.tool)
  const ghost = useRef<THREE.Group>(null), work = useRef<THREE.Group>(null), rings = useRef<THREE.Group>(null), root = useRef<THREE.Group>(null)
  const { camera, gl, raycaster } = useThree()
  const m = useMemo(() => ({ plane: new THREE.Plane(), a: new THREE.Vector3(), b: new THREE.Vector3(), ndc: new THREE.Vector2() }), [])
  const shown = useRef<string | null>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (work.current && working) {
      const w = working.motion ?? 'press', p = v3(working.at)
      work.current.position.copy(p)
      if (w === 'press') work.current.position.y += 0.05 + 0.05 * Math.sin(t * 5)
      if (w === 'saw') work.current.position.x += 0.12 * Math.sin(t * 4)
      if (w === 'turn') work.current.rotation.y = t * 14
    }
    rings.current?.children.forEach((r) => { r.quaternion.copy(camera.quaternion); r.scale.setScalar(1 + 0.18 * Math.sin(t * 5)); r.visible = enabled && Boolean(drag.id || tool) })
    const g = ghost.current
    if (!g || !root.current) return
    if (!drag.id) { g.visible = false; return }
    const rect = gl.domElement.getBoundingClientRect()
    m.ndc.set(((drag.x - rect.left) / rect.width) * 2 - 1, -((drag.y - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(m.ndc, camera)
    let best: Target | null = null, near = 70
    for (const q of targets) {
      root.current.localToWorld(m.a.set(...q.at)).project(camera)
      const d = Math.hypot((m.a.x * 0.5 + 0.5) * rect.width + rect.left - drag.x, (-m.a.y * 0.5 + 0.5) * rect.height + rect.top - drag.y)
      if (d < near) { near = d; best = q }
    }
    if (best) g.position.set(...best.at)
    else {
      camera.getWorldDirection(m.b)
      root.current.localToWorld(m.a.set(...(targets[0]?.at ?? [0, 0, 0])))
      m.plane.setFromNormalAndCoplanarPoint(m.b, m.a)
      if (raycaster.ray.intersectPlane(m.plane, m.a)) g.position.copy(root.current.worldToLocal(m.a))
    }
    g.visible = true
    if (shown.current !== drag.id) { shown.current = drag.id; g.children.forEach((c) => { c.visible = c.name === drag.id }) }
    if (drag.dropped) { const id = drag.id; drag.id = null; drag.dropped = false; if (best && enabled) onUse(id, best.name) }
  })
  return (
    <group ref={root}>
      {enabled && targets.map((q) => <Marker key={q.name} at={q.at} label={q.name} tone='amber' always={Boolean(tool)} onClick={() => tool && onUse(tool, q.name)} />)}
      <group ref={rings}>{targets.map((q) => <mesh key={q.name} position={q.at} renderOrder={9}><ringGeometry args={[0.1, 0.118, 40]} /><meshBasicMaterial color='#fbbf24' transparent opacity={0.85} depthTest={false} /></mesh>)}</group>
      <group ref={ghost} visible={false} rotation={[0.35, 0, -0.45]} scale={scale}>{tool && <group name={tool}><Tool id={tool} /></group>}</group>
      {working && <group ref={work} position={working.at} rotation={working.tilt ?? [0.35, 0, -0.45]} scale={scale}><Tool id={working.tool} fill={working.fill} /></group>}
    </group>
  )
}
