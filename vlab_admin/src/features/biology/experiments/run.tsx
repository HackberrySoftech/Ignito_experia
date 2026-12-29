/** Connects an experiment's engine to its scene and panels. */
import { useEffect, useRef, type FC } from 'react'
import { useFrame } from '@react-three/fiber'
import { bio, runtime, useBio, type Params } from '../store'
import type { V3 } from '../types'

export interface Engine { defaults: Params; create: () => any; step: (sim: any, p: any, dt: number) => void }
export interface LabModule {
  engine: Engine
  Scene?: FC
  /** A guided procedure: steps are done with instruments on marked structures. */
  guided?: boolean
  /** Nothing runs by itself: no pause or speed. */
  still?: boolean
  /** Replaces the 3D viewport, for example the microscope with its eyepiece. */
  View?: FC
  Controls: FC
  Observe: FC
  /** Always-visible instrument over the viewport, such as an ECG strip. */
  Monitor?: FC
  tools?: { id: string; name: string }[]
  toolHint?: string
  camera?: { home: V3; target: V3; wide?: number }
  /** Current readings, stored with an observation. */
  reading?: () => Record<string, string | number>
  /** Specimen on the bench, stored with an observation. */
  specimen?: () => string | null
  about?: { aim: string; steps: string[]; theory: string[] }
}
/** Marks a guided step as done. */
export const mark = (event: string) => { if (runtime.sim) (runtime.sim.events ??= {})[event] = true }
/** One frame of the running experiment. */
export function advance(engine: Engine, dt: number) {
  const s = bio()
  if (s.run && runtime.sim && s.playing) engine.step(runtime.sim, s.run.params, Math.min(dt, 0.05) * s.speed)
}
/** Clock for experiments that draw in the page instead of the 3D canvas. */
export function PageClock({ engine }: { engine: Engine }) {
  useEffect(() => {
    let id = 0, last = performance.now(), wait = 0
    const frame = (t: number) => { const dt = (t - last) / 1000; last = t; advance(engine, dt); wait += dt; if (wait > 0.14) { wait = 0; bio().set({ tick: bio().tick + 1 }) } id = requestAnimationFrame(frame) }
    id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(id)
  }, [engine])
  return null
}
/** Parameters only: for scenes, which read `runtime.sim` themselves every frame. */
export const useParams = () => useBio((s) => s.run!.params)
/** Parameters and live values: re-renders about 7 times a second. */
export function useLive<S = any>() {
  const p = useBio((s) => s.run!.params)
  useBio((s) => s.tick)
  return { p, set: useBio((s) => s.setParam), sim: runtime.sim as S }
}
export function Runner({ engine }: { engine: Engine }) {
  const wait = useRef(0)
  useFrame((_, dt) => {
    if (!bio().run || !runtime.sim) return
    advance(engine, dt)
    wait.current += dt
    const s = bio()
    if (wait.current > 0.14) { wait.current = 0; s.set({ tick: s.tick + 1 }) }
  })
  return null
}
