/** Which of the two laboratories is open, and what belongs in it. The rules are in @biology/data/labs.js. */
import { useMemo } from 'react'
import { INSTRUMENTS } from '@biology/data/instruments.js'
import { diseaseLab, experimentLab, inLab, instrumentLab, organismLab, specimenLab, topicLab } from '@biology/data/labs.js'
import { useContent, type ExperimentCard, type ListOf, type TopicCard } from './content'
import { useBio } from './store'

export type Lab = 'human' | 'micro'
export const LAB_INFO = {
  human: { name: 'Human Biology', path: '/student/biology-lab' },
  micro: { name: 'Microbiology', path: '/student/microbiology-lab' },
} as const
export interface DiseaseCard { slug: string; name: string; diseaseCategory: string; description: string; symptomsOverview: string[] | null; organ: string | null }

export const useLab = () => useBio((s) => s.lab)
export const here = {
  experiment: (e: { slug: string; category: string }, lab: Lab) => inLab(experimentLab(e), lab),
  topic: (t: { slug: string; category: string }, lab: Lab) => inLab(topicLab(t), lab),
  organism: (o: { slug: string; organismType: string }, lab: Lab) => inLab(organismLab(o), lab),
  disease: (d: { diseaseCategory: string; organ: string | null }, lab: Lab) => inLab(diseaseLab(d), lab),
  specimen: (s: { specimenType: string }, lab: Lab) => inLab(specimenLab(s), lab),
}
/** A published list with only the entries of the open laboratory. */
function useOwn<T>(path: string, keep: (x: T, lab: Lab) => boolean) {
  const lab = useLab(), q = useContent<ListOf<T>>(path), data = useMemo(() => (q.data ? { ...q.data, items: q.data.items.filter((x) => keep(x, lab)) } : null), [q.data, lab])
  return { ...q, data }
}
export const useExperiments = () => useOwn<ExperimentCard>('/experiments?limit=200', here.experiment)
export const useTopics = () => useOwn<TopicCard>('/topics?limit=200', here.topic)
export const useDiseases = () => useOwn<DiseaseCard>('/diseases?limit=200', here.disease)
export const useInstruments = () => { const lab = useLab(); return useMemo(() => INSTRUMENTS.filter((i) => inLab(instrumentLab(i), lab)), [lab]) }
