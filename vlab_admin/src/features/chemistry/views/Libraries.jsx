import { useState } from 'react'
import { CheckCircle2, Clock, FlaskConical } from 'lucide-react'
import { REACTION_TYPES } from '@chemistry/data/reactions.js'
import { REFERENCES } from '@chemistry/data/references.js'
import { CARD_FOOT, PRIMARY_SM, SECONDARY_SM } from '@/components/lab-shell/LabParts'
import { chemistryApi } from '../api'
import { useLab } from '../store'
import { Accuracy, Failed, Loading, Page, field, fieldAuto, useLoad } from '../ui'

export function ExperimentLibrary({ onStart, onReport, initial = '' }) {
  const { data, error, reload } = useLoad(() => Promise.all([chemistryApi.experiments(), chemistryApi.categories(), chemistryApi.attempts()]))
  const [query, setQuery] = useState(''), [category, setCategory] = useState(initial)
  if (error) return <Failed onRetry={reload}>{error}</Failed>
  if (!data) return <Loading>Loading the experiments…</Loading>
  const [experiments, categories, attempts] = data
  const q = query.trim().toLowerCase()
  const list = experiments.filter((e) => (!category || e.category === category) && `${e.title} ${e.objective}`.toLowerCase().includes(q))
  const best = (id) => attempts.filter((a) => a.experimentId === id && a.status !== 'IN_PROGRESS').reduce((m, a) => Math.max(m, Number(a.facultyScore ?? a.score)), -1)
  return (
    <Page title='Experiments' intro={`${experiments.length} guided experiments. Every result comes from your own simulated measurements.`}>
      <div className='flex flex-wrap gap-2'>
        <input aria-label='Search experiments' className={`${field} max-w-md min-w-52 flex-1`} placeholder='Search experiments' value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label='Category' className={fieldAuto} value={category} onChange={(e) => setCategory(e.target.value)}><option value=''>All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {!list.length && <p className='text-sm text-muted-foreground'>No experiment matches this search.</p>}
      {categories.filter((c) => list.some((e) => e.category === c.id)).map((c) => (
        <section key={c.id} className='space-y-2'>
          <div><h2 className='text-lg font-semibold'>{c.name}</h2><p className='text-sm text-muted-foreground'>{c.description}</p></div>
          <ul className='grid gap-3 md:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-4'>
            {list.filter((e) => e.category === c.id).map((e) => {
              const open = attempts.some((a) => a.experimentId === e.id && a.status === 'IN_PROGRESS'), score = best(e.id), report = attempts.find((a) => a.experimentId === e.id && a.status !== 'IN_PROGRESS')
              return (
                <li key={e.id} className='flex flex-col gap-2 rounded-lg border bg-white p-4'>
                  <div className='flex items-start justify-between gap-2'><h3 className='font-semibold'>{e.number}. {e.title}</h3>{open ? <span className='shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900'>In progress</span> : report && <span className='flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800'><CheckCircle2 className='h-3.5 w-3.5' />Done</span>}</div>
                  <p className='flex-1 text-sm text-muted-foreground'>{e.objective}</p>
                  <div className='flex flex-wrap items-center gap-2 text-xs'><span>{e.level}</span><span className='flex items-center gap-1'><Clock className='h-3.5 w-3.5' />{e.minutes} min</span><Accuracy level={e.accuracy} />{score >= 0 && <span className='font-medium text-emerald-800'>Best score {score}%</span>}</div>
                  <div className='mt-1 flex flex-wrap justify-end gap-2'>
                    {report && <button type='button' onClick={() => onReport(report.id)} className={`${SECONDARY_SM} w-32`}>Open report</button>}
                    <button type='button' onClick={() => onStart(e.id)} className={report && !open ? `${SECONDARY_SM} w-32` : PRIMARY_SM.replace('ml-auto ', '')}>{open ? 'Continue' : report ? 'Do it again' : 'Start experiment'}</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </Page>
  )
}

const conditions = ({ conditions: c = {} }) => [
  c.pHmin != null && `pH ${c.pHmin} or higher`, c.pHmax != null && `pH ${c.pHmax} or lower`, c.Tmin != null && `${c.Tmin} °C or hotter`, c.dry && 'dry solid', c.ignited && 'ignited', c.catalyst && `catalyst: ${c.catalyst}`, c.warm,
].filter(Boolean).join(', ')
const rate = (r) => (!r.rate ? null : r.rate.fast ? 'Fast: reaches completion on mixing' : `Rate constant ${r.rate.k} at ${r.rate.Tref ?? 25} °C${r.rate.Ea ? `, activation energy ${r.rate.Ea} kJ/mol` : ''}`)

export function ReactionLibrary({ onUse }) {
  const ds = useLab((s) => s.ds)
  const [query, setQuery] = useState(''), [type, setType] = useState('')
  const q = query.trim().toLowerCase()
  const list = ds.reactions.filter((r) => (!type || r.type === type) && `${r.name} ${r.equation} ${r.net || ''}`.toLowerCase().includes(q))
  return (
    <Page title='Reaction library' intro='The balanced reactions in the validated model. Acid–base, precipitation and complex equilibria are also solved from published constants, so mixtures not listed here can still react.'
      action={<button type='button' onClick={onUse} className='flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90'><FlaskConical className='h-4 w-4' />Open workspace</button>}>
      <div className='flex flex-wrap gap-2'>
        <input aria-label='Search reactions' className={`${field} max-w-md min-w-52 flex-1`} placeholder='Search name or formula' value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label='Reaction type' className={fieldAuto} value={type} onChange={(e) => setType(e.target.value)}><option value=''>All types</option>{Object.entries(REACTION_TYPES).filter(([k]) => ds.reactions.some((r) => r.type === k)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </div>
      <p role='status' className='text-sm text-muted-foreground'>{list.length} reactions</p>
      <ul className='grid gap-3 lg:grid-cols-2 min-[1700px]:grid-cols-3'>
        {list.map((r) => (
          <li key={r.id} className='space-y-1.5 rounded-lg border bg-white p-4 text-sm'>
            <div className='flex flex-wrap items-center justify-between gap-2'><h2 className='font-semibold'>{r.name}</h2><Accuracy level={r.accuracy} /></div>
            <p className='text-base'>{r.equation}</p>
            {r.net && r.net !== r.equation && <p className='text-muted-foreground'>Net: {r.net}</p>}
            <p>{r.observation}</p>
            <p className='text-xs text-muted-foreground'>{[REACTION_TYPES[r.type], rate(r), conditions(r), r.dH != null && `ΔH ${r.dH} kJ/mol`].filter(Boolean).join(' · ')}</p>
            {r.refs?.length > 0 && <p className='text-xs text-muted-foreground'>{r.refs.map((k) => REFERENCES[k]).filter(Boolean).join(' ')}</p>}
          </li>
        ))}
      </ul>
    </Page>
  )
}
