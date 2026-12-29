/** The lists of the Physics laboratory: experiments, the student's own work, constants and references. */
import { useState } from 'react'
import { BookOpen, ExternalLink, Trash2 } from 'lucide-react'
import { CARD, CARD_FOOT, CARDS, FIELD, LabEmpty, PRIMARY_SM, SECONDARY_SM } from '@/components/lab-shell/LabParts'
import { Card } from '@/components/ui/card'
import type { PhysicsCategory, PhysicsConstant, PhysicsExperimentSummary, PhysicsReference, PhysicsSessionSummary, SavedPhysicsSimulation } from '../types'

const when = (d: string) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function ExperimentCatalogueView({ categories, experiments, category, query = '', onCategory, onOpen }: { categories: PhysicsCategory[]; experiments: PhysicsExperimentSummary[]; category?: string; query?: string; onCategory: (id?: string) => void; onOpen: (id: string) => void }) {
  const [search, setSearch] = useState(query), [level, setLevel] = useState(''), q = search.trim().toLowerCase()
  const shown = experiments.filter((e) => (!category || e.categoryId === category) && (!level || e.difficulty === level) && `${e.title} ${e.summary} ${e.categoryName}`.toLowerCase().includes(q))
  return (
    <>
      <div className='flex flex-wrap gap-2'>
        <input aria-label='Search experiments' placeholder='Search experiments' value={search} onChange={(e) => setSearch(e.target.value)} className={`${FIELD} max-w-md min-w-52 flex-1`} />
        <select aria-label='Branch' value={category ?? ''} onChange={(e) => onCategory(e.target.value || undefined)} className={`${FIELD} max-w-full`}><option value=''>All branches</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label='Level' value={level} onChange={(e) => setLevel(e.target.value)} className={FIELD}><option value=''>All levels</option>{['Foundation', 'Intermediate', 'Advanced'].map((l) => <option key={l}>{l}</option>)}</select>
      </div>
      <p role='status' className='text-sm text-slate-600'>{shown.length ? `${shown.length} experiments` : 'No experiment matches this search.'}</p>
      <ul className={CARDS}>{shown.map((e) => (
        <li key={e.id} className={`${CARD} flex flex-col gap-2 p-4`}>
          <h2 className='font-semibold text-slate-900'>{e.number}. {e.title}</h2>
          <p className='line-clamp-3 flex-1 text-sm text-slate-600'>{e.summary}</p>
          <div className={CARD_FOOT}><p className='min-w-0 flex-1 text-xs text-slate-600'>{[!category && e.categoryName, e.difficulty, e.durationMinutes && `${e.durationMinutes}\u00a0min`].filter(Boolean).join(' · ')}</p>
          <button type='button' aria-label={`Start ${e.title}`} onClick={() => onOpen(e.id)} className={PRIMARY_SM}>Start experiment</button></div>
        </li>
      ))}</ul>
    </>
  )
}

export function MySimulationsView({ sessions, onOpen }: { sessions: PhysicsSessionSummary[]; onOpen: (expId: string, params: Record<string, number>) => void }) {
  if (!sessions.length) return <LabEmpty>You have not opened an experiment yet. Start one from Experiments and it will be listed here.</LabEmpty>
  return (
    <ul className={CARDS}>{sessions.map((s) => (
      <li key={s.id} className={`${CARD} flex flex-col gap-2 p-4`}>
        <h2 className='font-semibold text-slate-900'>{s.title}</h2>
        <div className={`${CARD_FOOT} mt-auto`}><p className='min-w-0 flex-1 text-xs text-slate-600'>Last opened {when(s.updatedAt)}</p>
        <button type='button' aria-label={`Continue ${s.title}`} onClick={() => onOpen(s.experimentId, s.parameters)} className={PRIMARY_SM}>Continue</button></div>
      </li>
    ))}</ul>
  )
}

export function SavedExperimentsView({ saved, onOpen, onDelete }: { saved: SavedPhysicsSimulation[]; onOpen: (s: SavedPhysicsSimulation) => void; onDelete: (id: number) => void }) {
  if (!saved.length) return <LabEmpty>Nothing is saved yet. Use Save Experiment inside an experiment to keep its settings.</LabEmpty>
  return (
    <ul className={CARDS}>{saved.map((item) => (
      <li key={item.id} className={`${CARD} flex flex-col gap-2 p-4`}>
        <h2 className='font-semibold text-slate-900'>{item.name}</h2>
        <p className='flex-1 text-xs text-slate-600'>{item.title}</p>
        <div className='mt-1 flex items-center justify-end gap-2'><button type='button' aria-label={`Open ${item.name}`} onClick={() => onOpen(item)} className={PRIMARY_SM}>Open</button><button type='button' aria-label={`Delete ${item.name}`} onClick={() => { if (window.confirm(`Delete "${item.name}"?`)) onDelete(item.id) }} className={SECONDARY_SM}><Trash2 className='h-4 w-4' /></button></div>
      </li>
    ))}</ul>
  )
}

export function LearningResourcesView({ constants, references }: { constants: PhysicsConstant[]; references: PhysicsReference[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Card className="border-border bg-card p-4 lg:col-span-7">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-foreground">
          <BookOpen className="h-4 w-4 text-primary" /> Fundamental Physical Constants (CODATA 2022)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-secondary text-muted-foreground">
              <tr><th className="p-2">Symbol</th><th className="p-2">Constant</th><th className="p-2">Value</th><th className="p-2">Unit</th></tr>
            </thead>
            <tbody>
              {constants.map((c) => (
                <tr key={c.symbol} className="border-t border-border">
                  <td className="p-2 font-mono font-bold text-primary">{c.symbol}</td>
                  <td className="p-2 text-foreground">{c.name}</td>
                  <td className="p-2 font-mono text-foreground">{Math.abs(c.value) < 0.01 || Math.abs(c.value) >= 1e6 ? c.value.toExponential(5) : c.value}</td>
                  <td className="p-2 font-mono text-muted-foreground">{c.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="border-border bg-card p-4 lg:col-span-5">
        <h3 className="mb-3 text-sm font-bold text-foreground">University Scientific References</h3>
        <div className="space-y-2.5">
          {references.map((r, i) => (
            <div key={i} className="rounded-lg border border-border bg-secondary/50 p-3 text-xs">
              <div className="font-semibold text-foreground">{r.title}</div>
              <div className="mt-0.5 text-muted-foreground">{r.authors} · {r.publication} ({r.year})</div>
              {r.url && (
                <a href={r.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                  Visit source <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
