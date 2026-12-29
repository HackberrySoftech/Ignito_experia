/** The 3D simulations inside the laboratory: cards of one category or all of them, and the simulation itself. */
import { useState } from 'react'
import { CARD_FOOT, PRIMARY_SM } from '@/components/lab-shell/LabParts'
import SciencePlayer from '@/features/science-lab/Player'
import { findDefinition } from '@/features/science-lab/registry'
import { Loading, Page, field, fieldAuto } from '../ui'

export const categoryOf = (search) => (search.sim ? findDefinition(search.sim)?.category : search.category)

export function Simulations({ sims, category, sim, go }) {
  const [query, setQuery] = useState('')
  if (sim) return <SciencePlayer key={sim} simId={sim} onBack={() => go({ view: 'simulations', category: categoryOf({ sim }) })} />
  const current = sims.categories.find((c) => c.id === category), q = query.trim().toLowerCase()
  const shown = sims.list.filter((d) => (!current || d.category === current.id) && `${d.title} ${d.summary} ${d.covers.join(' ')}`.toLowerCase().includes(q))
  return (
    <Page title={current ? current.name : '3D Simulations'} intro={current?.description || 'Change a value and watch what happens. There are no tests or scores here.'}>
      <div className='flex flex-wrap gap-2'>
        <input aria-label='Search simulations' className={`${field} max-w-md min-w-52 flex-1`} placeholder='Search simulations or topics' value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label='Category' className={`${fieldAuto} max-w-full`} value={current?.id || ''} onChange={(e) => go({ view: 'simulations', category: e.target.value || undefined })}><option value=''>All simulations</option>{sims.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {sims.error && <p role='status' className='rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950'>Could not check which simulations are available ({sims.error}). All of them are shown.</p>}
      {!sims.ready ? <Loading>Loading the simulations…</Loading> : !shown.length ? <p className='text-sm text-muted-foreground'>No simulation matches this search.</p> : (
        <ul className='grid gap-3 md:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-4'>{shown.map((d) => (
          <li key={d.id} className='flex flex-col gap-2 rounded-lg border bg-white p-4'>
            <div className='flex items-start justify-between gap-2'><h2 className='font-semibold'>{d.title}</h2>{d.inactive && <span className='shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900'>Inactive</span>}</div>
            <p className='flex-1 text-sm text-muted-foreground'>{d.summary}</p>
            <div className={CARD_FOOT}><p className='min-w-0 flex-1 text-xs text-slate-600'>{current ? `Topics: ${d.covers.slice(0, 4).join(', ')}` : d.categoryName}</p>
            <button type='button' aria-label={`Open ${d.title}`} onClick={() => go({ view: 'simulations', sim: d.id })} className={PRIMARY_SM}>Open simulation</button></div>
          </li>
        ))}</ul>
      )}
    </Page>
  )
}
