/** Dashboard: the one thing to do next, then the parts of the laboratory in the order a student uses them. */
import { lazy, Suspense } from 'react'
import { FlaskConical } from 'lucide-react'
import { CARD as card, Columns, LabHome, NextStep, NextStepLoading } from '@/components/lab-shell/LabParts'
import { MOLECULE_MODELS } from '@chemistry/engine/MolecularVisualizationEngine.js'
import { chemistryApi } from './api'
import { NAV } from './nav'
import { Failed, dateTime, hasWebGL, useLoad } from './ui'

const MoleculeModel = lazy(() => import('./scene/Models').then((m) => ({ default: m.MoleculeModel })))
const nothing = () => {}
const isOpen = (a) => a.status === 'IN_PROGRESS'

function NextUp({ experiments, attempts, go }) {
  const running = attempts.find(isOpen), tried = new Set(attempts.map((a) => a.experimentId))
  const next = [...experiments].sort((a, b) => a.number - b.number).find((e) => !tried.has(e.id))
  const start = (id) => go({ view: 'workspace', experiment: id })
  const [label, title, note, action, run] = running
    ? ['Continue where you stopped', running.title, `Last worked on ${dateTime(running.updatedAt)}`, 'Continue', () => start(running.experimentId)]
    : next
      ? [attempts.length ? 'Your next experiment' : 'New here? Start with this experiment', next.title, next.objective, attempts.length ? 'Start experiment' : 'Start your first experiment', () => start(next.id)]
      : ['Well done', 'You have done every experiment', 'Repeat any of them, or work freely at the bench.', 'Open the workspace', () => go({ view: 'workspace' })]
  return <NextStep icon={FlaskConical} label={label} title={title} note={note} action={action} onAction={run} other={running && next && { name: 'All experiments', onClick: () => go({ view: 'experiments' }) }} />
}

/** Finished experiments of each subject area. */
function Areas({ experiments, attempts, categories, go }) {
  const done = new Set(attempts.filter((a) => !isOpen(a)).map((a) => a.experimentId))
  const areas = categories.map((c) => ({ ...c, all: experiments.filter((e) => e.category === c.id) })).filter((c) => c.all.length)
  return (
    <section>
      <div className='mb-2.5 flex items-baseline justify-between gap-3'><h2 className='text-sm font-semibold text-slate-900'>Your progress by subject</h2><span className='text-xs text-slate-600 tabular-nums'>{experiments.filter((e) => done.has(e.id)).length} of {experiments.length} experiments done</span></div>
      <ul className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-6'>{areas.map((c) => {
        const n = c.all.filter((e) => done.has(e.id)).length
        return (
          <li key={c.id}><button type='button' onClick={() => go({ view: 'experiments', category: c.id })} className={`${card} h-full w-full p-3.5 text-left hover:border-primary/60`}>
            <span className='flex items-baseline justify-between gap-2'><span className='text-sm font-medium text-slate-900'>{c.name}</span><span className='shrink-0 text-xs text-slate-600 tabular-nums'>{n} of {c.all.length}</span></span>
            <span role='progressbar' aria-label={`${c.name} experiments done`} aria-valuenow={n} aria-valuemin={0} aria-valuemax={c.all.length} className='my-2 block h-1.5 overflow-hidden rounded-full bg-slate-200'><span className='block h-full rounded-full bg-emerald-600' style={{ width: `${(n / c.all.length) * 100}%` }} /></span>
            <span className='block text-xs text-slate-600'>{c.description}</span>
          </button></li>
        )
      })}</ul>
    </section>
  )
}

function Recent({ attempts, go }) {
  return (
    <section>
      <div className='mb-2.5 flex items-baseline justify-between'><h2 className='text-sm font-semibold text-slate-900'>Your recent experiments</h2><button type='button' onClick={() => go({ view: 'attempts' })} className='text-xs font-semibold text-primary hover:underline'>See all</button></div>
      <ul className={`${card} divide-y divide-slate-100`}>{attempts.slice(0, 4).map((a) => (
        <li key={a.id} className='flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm'>
          <span className='min-w-48 flex-1 font-medium text-slate-900'>{a.title}</span>
          <span className='text-xs text-slate-600'>{dateTime(a.updatedAt)}</span>
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isOpen(a) ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>{isOpen(a) ? 'In progress' : `Done, ${Number(a.facultyScore ?? a.score)}%`}</span>
          <button type='button' className='text-xs font-semibold text-primary hover:underline' onClick={() => go(isOpen(a) ? { view: 'workspace', experiment: a.experimentId } : { view: 'reports', report: a.id })}>{isOpen(a) ? 'Continue' : 'Open report'}</button>
        </li>
      ))}</ul>
    </section>
  )
}

export function Home({ go }) {
  const { data, error, reload } = useLoad(() => Promise.all([chemistryApi.experiments(), chemistryApi.categories(), chemistryApi.attempts()]))
  const mine = data && { experiments: data[0], categories: data[1], attempts: data[2], go }
  return (
    <LabHome title='Chemistry Lab' intro='Learn about substances, explore how they react, then do the experiments yourself. Every result is calculated from your own measurements.'
      picture={hasWebGL() && <Suspense fallback={null}><MoleculeModel model={MOLECULE_MODELS.H2O} background='#ffffff' selected={null} onSelect={nothing} /></Suspense>}>
      {error ? <Failed onRetry={reload}>{error}</Failed> : mine ? <NextUp {...mine} /> : <NextStepLoading />}
      <Columns groups={NAV} onGo={(view) => go({ view })} />
      {mine && <Areas {...mine} />}
      {mine && mine.attempts.length > 0 && <Recent {...mine} />}
    </LabHome>
  )
}
