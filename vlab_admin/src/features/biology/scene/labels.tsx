/**
 * HTML labels pinned to points in the scene. All labels of a viewport are drawn by one React layer over the canvas.
 * (drei's <Html> opens a React root per label, and those roots throw when a canvas with labels is closed.)
 * Without a layer, as in the card pictures, labels are simply not drawn.
 */
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createStore, useStore, type StoreApi } from 'zustand'
import type { V3 } from '../types'

interface Entry { node: ReactNode }
export interface Labels { store: StoreApi<{ entries: Record<string, Entry> }>; elements: Map<string, HTMLDivElement> }
export const createLabels = (): Labels => ({ store: createStore(() => ({ entries: {} })), elements: new Map() })
export const LabelContext = createContext<Labels | null>(null)

export function LabelLayer({ labels }: { labels: Labels }) {
  const entries = useStore(labels.store, (s) => s.entries)
  return (
    <div className='pointer-events-none absolute inset-0 z-0 overflow-hidden'>
      {Object.entries(entries).map(([id, e]) => (
        <div key={id} ref={(el) => { if (el) labels.elements.set(id, el); else labels.elements.delete(id) }} className='absolute top-0 left-0' style={{ visibility: 'hidden' }}>{e.node}</div>
      ))}
    </div>
  )
}

const p = new THREE.Vector3()
export function Label({ position, order = 0, children }: { position?: V3; order?: number; children: ReactNode }) {
  const labels = useContext(LabelContext), id = useId(), g = useRef<THREE.Group>(null)
  const { camera, size } = useThree()
  useLayoutEffect(() => { labels?.store.setState((s) => ({ entries: { ...s.entries, [id]: { node: children } } })) }, [labels, id, children])
  useEffect(() => () => { labels?.store.setState((s) => { const { [id]: _gone, ...entries } = s.entries; return { entries } }) }, [labels, id])
  useFrame(() => {
    const el = labels?.elements.get(id)
    if (!el || !g.current) return
    let shown = true
    for (let o: THREE.Object3D | null = g.current; o; o = o.parent) if (!o.visible) shown = false
    g.current.getWorldPosition(p)
    const away = p.distanceTo(camera.position)
    p.project(camera)
    el.style.visibility = shown && p.z < 1 ? 'visible' : 'hidden'
    el.style.transform = `translate3d(${((p.x * 0.5 + 0.5) * size.width).toFixed(1)}px,${((-p.y * 0.5 + 0.5) * size.height).toFixed(1)}px,0) translate(-50%,-50%)`
    el.style.zIndex = String(order * 100 + Math.max(0, 99 - Math.round(away * 8)))
  })
  return <group ref={g} position={position} />
}
