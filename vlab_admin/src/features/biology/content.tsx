/** Published laboratory content from the API. Answers are kept for the visit, so moving between pages is instant. */
import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '@/lib/apiClient'
import { getApiOrigin } from '@/config/env'

const cache = new Map<string, Promise<any>>()
export const fetchContent = <T,>(path: string): Promise<T> => {
  let p = cache.get(path)
  if (!p) { p = apiRequest(`/biology${path}`); cache.set(path, p); p.catch(() => cache.delete(path)) }
  return p as Promise<T>
}
/** Sends a change and returns the answer. */
export const send = <T,>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: object): Promise<T> => apiRequest(`/biology${path}`, { method, ...(body ? { body: body as unknown as BodyInit } : {}) })
export const forget = (start: string) => { for (const k of cache.keys()) if (k.startsWith(start)) cache.delete(k) }

export interface Loaded<T> { data: T | null; error: string; /** The server has no biology tables yet. */ notReady: boolean; retry: () => void }
export const statusOf = (e: any): number | undefined => e?.status ?? e?.statusCode ?? e?.response?.status
export const messageOf = (e: unknown) => (e instanceof Error && e.message ? e.message : 'The server could not be reached.')
export function useContent<T>(path: string | null): Loaded<T> {
  const [s, set] = useState<{ path: string | null; data: T | null; error: string; notReady: boolean }>({ path: null, data: null, error: '', notReady: false }), [n, setN] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    fetchContent<T>(path).then((data) => live && set({ path, data, error: '', notReady: false }), (e) => live && set({ path, data: null, error: messageOf(e), notReady: statusOf(e) === 503 }))
    return () => { live = false }
  }, [path, n])
  const retry = useCallback(() => { set((o) => ({ ...o, error: '' })); setN((x) => x + 1) }, [])
  const now = s.path === path
  return { data: now ? s.data : null, error: now ? s.error : '', notReady: now && s.notReady, retry }
}

// ---- Records, as the API returns them ----
export interface Category { id: number; slug: string; name: string; parent: string | null; description: string; organisms: number; experiments: number; topics: number }
export interface ModelMeta { builder?: string; illustrative?: boolean; [k: string]: any }
export interface OrganismCard { id: number; slug: string; scientificName: string; commonName: string | null; organismType: string; morphology: string; gramReaction: string | null; sizeDescription: string | null; description: string; category: string; categoryName: string; level: string | null; fileUrl: string | null; fileFormat: string | null; metadata: ModelMeta | null; cameraConfig: any }
export interface OrganismStructure { id: number; name: string; description: string; biologicalFunction: string | null; mesh: string | null; position: string | null }
export interface OrganismRecord extends OrganismCard {
  characteristics: string[] | null; habitat: string | null; classification: string | null; educationalNotes: string | null
  taxonomy: Record<string, string | null> | null; structures: OrganismStructure[]
  models: { id: number; modelName: string; fileUrl: string | null; fileFormat: string; representationType: string; isPrimary: boolean }[]
  diseases: { slug: string; name: string; description: string }[]; experiments: { slug: string; title: string; simulationType: string }[]
  specimens: { slug: string; name: string }[]; related: { slug: string; scientificName: string; commonName: string | null; organismType: string }[]
}
export interface ExperimentCard { id: number; slug: string; title: string; shortDescription: string; estimatedDuration: number; simulationType: string; level: string; category: string; categoryName: string; steps: number; configuration: Record<string, any> | null }
export interface Step { stepNumber: number; title: string; instruction: string; expectedObservation: string | null; interactionConfig: { event?: string | null } | null }
export interface ExperimentRecord extends Omit<ExperimentCard, 'steps' | 'configuration'> {
  theory: string | null; learningObjectives: string[] | null; safetyNotes: string | null; steps: Step[]
  simulation: { template: string; configuration: Record<string, any>; defaultConfiguration: Record<string, any> | null } | null
  materials: { name: string; type: string }[]; instruments: { slug: string; name: string; purpose: string | null }[]; organisms: { slug: string; scientificName: string }[]; topic: { slug: string; title: string } | null
}
export interface TopicCard { id: number; slug: string; title: string; description: string; level: string; category: string; learningObjectives: string[] | null; linkConfig: { links: { view: string; id?: string; label?: string }[]; observation?: string | null } | null }
export interface TopicRecord extends TopicCard { theory: string; safetyNotes?: string | null; categoryName: string }
export interface SpecimenCard { id: number; slug: string; name: string; specimenType: string; description: string; specimenConfig: any; organism: string | null; scientificName: string | null; stain: string | null }
export interface ProgressRow { experiment: string; title: string; simulationType: string; status: string; percent: number; currentStep: number; completedAt: string | null; updatedAt: string }
export interface Favourite { type: string; slug: string; name: string }
export interface ListOf<T> { items: T[]; total: number; page: number; limit: number }

/** Address of an uploaded or supplied 3D file. */
export const fileUrl = (url: string) => (/^https?:/.test(url) ? url : url.startsWith('/glb_biology/') ? `${import.meta.env.BASE_URL}${url.slice(1)}` : `${getApiOrigin()}/api${url.startsWith('/api/') ? url.slice(4) : url}`)
/** The three learning levels keep one colour in the whole laboratory. */
export const LEVEL_STYLE: Record<string, string> = { beginner: 'bg-emerald-50 text-emerald-800', intermediate: 'bg-sky-50 text-sky-800', expert: 'bg-violet-50 text-violet-800' }

/** Shown when published content cannot be loaded. */
export function Problem({ what, error, notReady, retry }: { what: string; error: string; notReady: boolean; retry: () => void }) {
  return (
    <div className='grid h-full min-h-64 place-items-center p-6'>
      <div role='alert' className='max-w-md rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950'>
        <p className='font-semibold'>{notReady ? 'The biology content has not been set up on this server yet' : `${what} could not be loaded`}</p>
        <p className='mt-1 text-xs leading-relaxed'>{notReady ? 'An administrator needs to run the biology setup once. The body, organs, diseases, physiology experiments and operations work without it.' : error}</p>
        <button type='button' onClick={retry} className='mt-3 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90'>Try again</button>
      </div>
    </div>
  )
}
export const Loading = ({ what }: { what: string }) => <div role='status' className='grid h-full min-h-40 place-items-center text-sm text-slate-500'>Loading {what}…</div>
