/** Pictures of the real 3D models for cards and the tool tray. One hidden canvas draws them in turn, then closes. */
import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { create } from 'zustand'
import { Tool } from '../instruments/models'
import { findOrgan } from '../organs/catalogue'
import { findDisease } from '../diseases/catalogue'
import { Micro } from '../scene/micro'
import { OrganismModel } from '../organisms/Organism'
import { known } from '../organisms/list'
import { LabThumb } from '../experiments/glass'
import { OrganModel } from '../scene/OrganModel'
import { DiseaseProps } from '../scene/parts'
import { Lights } from '../scene/Stage'
import type { DiseaseFx } from '../types'

const TURN = 10
const useThumbs = create<{ images: Record<string, string[]>; queue: string[] }>(() => ({ images: {}, queue: [] }))
const request = (key: string) => useThumbs.setState((s) => (s.images[key] || s.queue.includes(key) ? s : { queue: [...s.queue, key] }))
const finish = (key: string, frames: string[]) => useThumbs.setState((s) => ({ images: { ...s.images, [key]: frames }, queue: s.queue.filter((k) => k !== key) }))

const plain: DiseaseFx = {}
function Subject({ k }: { k: string }) {
  const [kind, id] = k.split(':')
  if (kind === 'tool') return <group rotation={[0.25, 0.5, -0.5]} scale={1.45}><group position={[0, -0.55, 0]}><Tool id={id} /></group></group>
  if (kind === 'lab') return <group rotation={[0.18, 0, 0]}><LabThumb id={id} /></group>
  if (kind === 'org') { const o = known.get(id); return o ? <group scale={0.92}><OrganismModel organism={o} view='normal' selected={null} /></group> : null }
  const disease = kind === 'disease' ? findDisease(id) : undefined
  const organ = findOrgan(disease ? disease.organ : id)
  if (!organ || organ.source.type === 'missing') return null
  if (organ.source.type === 'micro') return <Micro model={organ.source.model} disease={disease?.id} severity={disease ? 0.85 : 0} />
  return <><OrganModel source={organ.source} fx={disease?.fx ?? plain} severity={disease ? 0.9 : 0} /><DiseaseProps list={disease?.fx.props} severity={0.9} fade={disease?.id === 'parkinsons'} /></>
}
function Shot({ k }: { k: string }) {
  const { gl, scene, camera, advance } = useThree(), g = useRef<THREE.Group>(null)
  useEffect(() => {
    let stop = false
    const frames: string[] = []
    const turning = !/^(tool|lab):/.test(k)
    const next = (i: number) => {
      if (stop) return
      if (g.current) g.current.rotation.y = turning ? 0.25 + (i / TURN) * Math.PI * 2 : 0
      advance(performance.now() / 1000)
      gl.render(scene, camera)
      frames.push(gl.domElement.toDataURL('image/webp', 0.86))
      if (turning && i + 1 < TURN) setTimeout(() => next(i + 1), 0)
      else {
        // Free this canvas's copy of the large organ textures before the next subject.
        scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; [m?.map, m?.normalMap, m?.roughnessMap, m?.metalnessMap].forEach((t) => t?.dispose()) })
        finish(k, frames)
      }
    }
    const t = setTimeout(() => next(0), 40)
    return () => { stop = true; clearTimeout(t) }
  }, [k])
  return <group ref={g}><Subject k={k} /></group>
}
/** A model that cannot be drawn leaves an empty card picture instead of stopping the queue. */
class Skip extends Component<{ k: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { finish(this.props.k, []) }
  render() { return this.state.failed ? null : this.props.children }
}
export function ThumbStudio() {
  const first = useThumbs((s) => s.queue[0])
  if (!first) return null
  return (
    <div aria-hidden style={{ position: 'fixed', left: -2000, top: 0, width: 260, height: 260, pointerEvents: 'none' }}>
      <Skip key={first} k={first}><Canvas frameloop='never' dpr={1} camera={{ fov: 30, position: [0, 0.25, 4.6] }} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}>
        <Lights /><Suspense fallback={null}><Shot k={first} /></Suspense>
      </Canvas></Skip>
    </div>
  )
}

/** Turns the model while the pointer is over it. */
export function Thumb({ k, alt, className = '' }: { k: string; alt: string; className?: string }) {
  const frames = useThumbs((s) => s.images[k]), box = useRef<HTMLDivElement>(null), [i, setI] = useState(0), [hover, setHover] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { request(k); o.disconnect() } }, { rootMargin: '120px' })
    if (box.current) o.observe(box.current)
    return () => o.disconnect()
  }, [k])
  useEffect(() => {
    if (!hover || !frames || frames.length < 2) { setI(0); return }
    const t = setInterval(() => setI((x) => (x + 1) % frames.length), 130)
    return () => clearInterval(t)
  }, [hover, frames])
  return (
    <div ref={box} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} className={`relative grid place-items-center overflow-hidden ${className}`}>
      {frames?.length ? <img src={frames[i]} alt={alt} draggable={false} className='absolute inset-0 h-full w-full object-contain' /> : frames ? null : <div className='h-1/3 w-1/3 animate-pulse rounded-full bg-slate-400/25' aria-label={`Loading ${alt}`} />}
    </div>
  )
}
