/** The student's path through a laboratory: which lessons and experiments are done, and what comes next. */
import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import { viewInLab } from '@biology/data/labs.js'
import { useAuthStore } from '@/stores/auth-store'
import { useContent, type ProgressRow, type TopicCard } from './content'
import { here, useExperiments, useLab, useTopics, type Lab } from './lab'
import { useOrganisms } from './organisms/list'
import type { View } from './types'

export const LEVELS = [{ id: 'beginner', name: 'Beginner' }, { id: 'intermediate', name: 'Intermediate' }, { id: 'expert', name: 'Expert' }]
export type State = 'new' | 'started' | 'done'
export interface TopicLink { view: string; id?: string; label?: string }
/** Pages a lesson link can open. */
export const LINK_VIEWS: Record<string, [View, string]> = { systems: ['organs', 'Body systems'], organs: ['organs', 'Organ library'], body: ['body', 'Human body explorer'], diseases: ['diseases', 'Organ diseases'], infections: ['infections', 'Infectious diseases'], blood: ['blood', 'Blood cell laboratory'], instruments: ['instruments', 'Instruments'], microscope: ['microscope', 'Virtual microscope'], library: ['library', 'Microorganism library'], staining: ['staining', 'Staining laboratory'] }
export const isActivity = (l: TopicLink) => l.view === 'exp' || l.view === 'op'
/** Models are looked at first, then the student works with experiments and tools. */
export const isPractice = (l: TopicLink) => isActivity(l) || ['microscope', 'staining', 'instruments'].includes(l.view)

/** Lessons the student has opened. Kept in this browser; experiment progress is on the server. */
const useOpened = create<{ key: string; slugs: string[] }>(() => ({ key: '', slugs: [] }))
const read = (key: string): string[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
const keyNow = () => `biology-lessons-${useAuthStore.getState().auth.user?.userId ?? 'guest'}`
export function markOpened(slug: string) {
  const key = keyNow(), slugs = [...new Set([...read(key), slug])]
  try { localStorage.setItem(key, JSON.stringify(slugs)) } catch { /* storage is full or blocked: the tick lasts for this visit */ }
  useOpened.setState({ key, slugs })
}

/** The links of a lesson that belong to the open laboratory. A lesson can also point at the other one. */
const ownLinks = (links: TopicLink[], lab: Lab, organisms: ReturnType<typeof useOrganisms>['items'], experiments: { slug: string }[] | undefined) => links.filter((l) => {
  if (l.view === 'organism') return Boolean(organisms?.some((x) => x.slug === l.id && here.organism(x, lab)))
  if (isActivity(l)) return Boolean(experiments?.some((x) => x.slug === l.id))
  return viewInLab(l.view === 'organ' ? 'organs' : LINK_VIEWS[l.view]?.[0] ?? 'home', lab)
}).sort((a, b) => Number(isPractice(a)) - Number(isPractice(b)))

export interface Lesson { topic: TopicCard; links: TopicLink[]; state: State; n: number }
export function useFlow() {
  const lab = useLab(), topics = useTopics(), ex = useExperiments(), o = useOrganisms(), p = useContent<{ progress: ProgressRow[] }>('/progress'), opened = useOpened((s) => s.slugs)
  useEffect(() => { const key = keyNow(); if (useOpened.getState().key !== key) useOpened.setState({ key, slugs: read(key) }) }, [])
  return useMemo(() => {
    const experiments = ex.data?.items ?? [], rows = (p.data?.progress ?? []).filter((r) => experiments.some((e) => e.slug === r.experiment)), by = new Map(rows.map((r) => [r.experiment, r]))
    const stateOf = (slug: string): State => { const r = by.get(slug); return !r ? 'new' : r.status === 'completed' ? 'done' : 'started' }
    const lessons = LEVELS.flatMap((level) => (topics.data?.items ?? []).filter((t) => t.level === level.id).map((topic, i): Lesson => {
      const links = ownLinks(topic.linkConfig?.links ?? [], lab, o.items, ex.data?.items), work = links.filter(isActivity).map((l) => stateOf(l.id!)), seen = opened.includes(topic.slug)
      // A lesson is done when its experiments are. One without experiments is done once it was read.
      const state: State = work.length ? (work.every((w) => w === 'done') ? 'done' : seen || work.some((w) => w !== 'new') ? 'started' : 'new') : seen ? 'done' : 'new'
      return { topic, links, state, n: i + 1 }
    }))
    const count = (level: string) => { const l = lessons.filter((x) => x.topic.level === level); return { total: l.length, done: l.filter((x) => x.state === 'done').length } }
    return {
      ready: Boolean(topics.data && ex.data && (p.data || p.error)), lessons, experiments, rows, stateOf, percentOf: (slug: string) => Math.round(by.get(slug)?.percent ?? 0), count,
      /** The first lesson that is not finished. */
      next: lessons.find((l) => l.state !== 'done') ?? null,
      /** The experiment the student worked on last and did not finish. */
      running: rows.filter((r) => r.status !== 'completed').sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0] ?? null,
    }
  }, [lab, topics.data, ex.data, o.items, p.data, p.error, opened])
}
