import { create } from 'zustand'
import type { ModelView } from './scene/model'
import type { Lab } from './lab'
import type { V3, View } from './types'

export type CameraPreset = 'front' | 'back' | 'left' | 'right' | 'top' | 'reset'
export type Tab = 'overview' | 'disease' | 'experiment' | 'procedure' | 'observations'
export interface LogEntry { t: number; text: string; kind: 'info' | 'good' | 'warn' }
export type Params = Record<string, any>
export interface Run { id: string; params: Params }

/** Live simulation state. It changes every frame, so it stays outside React; `tick` tells the readouts to refresh. */
export const runtime: { sim: any; started: number } = { sim: null, started: Date.now() }

/** One activity of the lesson the student is following. */
export interface LessonStep { view: View; id?: string; name: string; note: string; open: () => void }
export interface LessonRun { slug: string; title: string; steps: LessonStep[]; after: { slug: string; title: string } | null }

interface BioState {
  lesson: LessonRun | null
  lab: Lab
  go: (view: View, id?: string, disease?: string) => void
  // viewer
  tab: Tab
  structure: string | null
  hidden: string[]
  explode: number
  section: { on: boolean; axis: 'x' | 'y' | 'z'; pos: number }
  xray: boolean
  labels: boolean
  severity: number
  compare: 'normal' | 'affected' | 'both'
  camera: { preset?: CameraPreset; focus?: V3; zoom?: number; n: number }
  /** Microscopic models: how much of the inside is shown, and slow rotation. */
  mode: ModelView
  spin: boolean
  // layout
  nav: boolean
  side: boolean
  // tools
  tool: string | null
  // running experiment or operation
  run: Run | null
  playing: boolean
  speed: number
  tick: number
  log: LogEntry[]
  set: (p: Partial<BioState>) => void
  resetViewer: () => void
  look: (c: { preset?: CameraPreset; focus?: V3; zoom?: number }) => void
  addLog: (text: string, kind?: LogEntry['kind']) => void
  setParam: (p: Params) => void
}

const viewer = { structure: null, hidden: [], explode: 0, section: { on: false, axis: 'z' as const, pos: 0 }, xray: false, labels: true, mode: 'normal' as const, spin: false }

export const useBio = create<BioState>((set) => ({
  lab: 'human',
  lesson: null,
  go: () => undefined,
  tab: 'overview',
  ...viewer,
  severity: 0.8,
  compare: 'both',
  camera: { n: 0 },
  nav: true,
  side: true,
  tool: null,
  run: null,
  playing: true,
  speed: 1,
  tick: 0,
  log: [],
  set: (p) => set(p),
  resetViewer: () => set((s) => ({ ...viewer, camera: { preset: 'reset', n: s.camera.n + 1 } })),
  look: (c) => set((s) => ({ camera: { ...c, n: s.camera.n + 1 } })),
  addLog: (text, kind = 'info') => set((s) => ({ log: [...s.log.slice(-119), { t: Math.round((Date.now() - runtime.started) / 1000), text, kind }] })),
  setParam: (p) => set((s) => (s.run ? { run: { ...s.run, params: { ...s.run.params, ...p } } } : {})),
}))
export const bio = () => useBio.getState()
