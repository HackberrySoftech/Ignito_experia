/** The Mathematics laboratory: dashboard, experiments by subject, and the experiment itself. */
import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { BarChart3, Box, Home as HomeIcon, Sigma, Users } from 'lucide-react'
import { CARD, CARDS, Column, FIELD, LabHome, LabPage, NextStep, NextStepLoading, PRIMARY_SM } from '@/components/lab-shell/LabParts'
import { LabSidebar, type Icon, type NavGroup } from '@/components/lab-shell/LabSidebar'
import '@/components/lab-shell/lab-shell.css'
import { useSimulations } from '@/features/science-lab/Catalog'
import SciencePlayer from '@/features/science-lab/Player'
import { findDefinition } from '@/features/science-lab/registry'
import { useAuthStore } from '@/stores/auth-store'

export type MathSearch = { view?: 'experiments'; sim?: string; category?: string; q?: string }
const NAV: NavGroup[] = [
  { items: [{ view: 'home', name: 'Dashboard', icon: HomeIcon }] },
  { name: 'Practise', items: [{ view: 'experiments', name: 'Experiments', icon: Box }] },
]
const ICONS: Record<string, Icon> = { 'linear-algebra': Box, 'probability-statistics': BarChart3, 'queuing-theory': Users }

type Sims = ReturnType<typeof useSimulations>
type Go = (s: MathSearch) => void

/** Three planes meeting in a point: x, y and z axes with a vector. */
const Picture = () => (
  <svg viewBox='0 0 320 200' className='h-full w-full' aria-hidden='true'>
    <g fill='#be2126' fillOpacity='0.08' stroke='#be2126' strokeOpacity='0.35'><path d='M160 130 70 168 160 196 250 158z' /><path d='M160 130 70 168V72L160 34z' /><path d='M160 130 250 158V62L160 34z' /></g>
    <g stroke='#475569' strokeWidth='2'><path d='M160 130 58 173M160 130 266 163M160 130V20' /></g>
    <path d='M160 130 186 74' stroke='#be2126' strokeWidth='4' strokeLinecap='round' /><circle cx='188' cy='70' r='6' fill='#be2126' />
    <g fill='#475569' fontSize='13' fontStyle='italic'><text x='46' y='182'>x</text><text x='272' y='170'>y</text><text x='166' y='22'>z</text></g>
  </svg>
)

function Home({ sims, last, go }: { sims: Sims; last: string | null; go: Go }) {
  const recent = sims.list.find((d) => d.id === last), first = sims.list[0], pick = recent ?? first
  return (
    <LabHome title='Mathematics Lab' intro='See the mathematics in 3D. Change a value and the shape, the distribution or the queue responds at once.' picture={<Picture />} search={{ placeholder: 'Search experiments or topics', onSearch: (q) => go({ view: 'experiments', q: q || undefined }) }}>
      {!sims.ready ? <NextStepLoading /> : pick && <NextStep icon={Sigma} label={recent ? 'You opened this last' : 'New here? Start with this experiment'} title={pick.title} note={pick.categoryName} action={recent ? 'Open again' : 'Start experiment'} onAction={() => go({ sim: pick.id })} other={{ name: 'All experiments', onClick: () => go({ view: 'experiments' }) }} />}
      <div className='grid items-start gap-4 lg:grid-cols-3'>{sims.categories.map((c) => (
        <Column key={c.id} title={c.name} icon={ICONS[c.id] ?? Sigma} text={c.description} items={[
          ...sims.list.filter((d) => d.category === c.id).slice(0, 5).map((d) => ({ key: d.id, name: d.title, onClick: () => go({ sim: d.id }) })),
          { key: 'all', name: `See all ${c.count} experiments`, icon: ICONS[c.id] ?? Sigma, onClick: () => go({ view: 'experiments', category: c.id }) },
        ]} />
      ))}</div>
    </LabHome>
  )
}

function Experiments({ sims, category, q: initial = '', go }: { sims: Sims; category?: string; q?: string; go: Go }) {
  const [query, setQuery] = useState(initial), current = sims.categories.find((c) => c.id === category), q = query.trim().toLowerCase()
  const shown = sims.list.filter((d) => (!current || d.category === current.id) && `${d.title} ${d.summary} ${d.covers.join(' ')}`.toLowerCase().includes(q))
  return (
    <LabPage title={current?.name ?? 'Experiments'} intro={current?.description || `${sims.list.length} experiments. Open one, follow its tasks and watch the model respond.`}>
      <div className='flex flex-wrap gap-2'>
        <input aria-label='Search experiments' placeholder='Search experiments or topics' value={query} onChange={(e) => setQuery(e.target.value)} className={`${FIELD} max-w-md min-w-52 flex-1`} />
        <select aria-label='Subject' value={current?.id ?? ''} onChange={(e) => go({ view: 'experiments', category: e.target.value || undefined })} className={`${FIELD} max-w-full`}><option value=''>All subjects</option>{sims.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {sims.error && <p role='status' className='rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950'>Could not check which experiments are available ({sims.error}). All of them are shown.</p>}
      {sims.ready && !shown.length && <p className='text-sm text-slate-600'>No experiment matches this search.</p>}
      <ul className={CARDS}>{sims.ready && shown.map((d) => (
        <li key={d.id} className={`${CARD} flex flex-col gap-2 p-4`}>
          <div className='flex items-start justify-between gap-2'><h2 className='font-semibold text-slate-900'>{d.title}</h2>{d.inactive && <span className='shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900'>Inactive</span>}</div>
          {!current && <p className='text-xs font-medium text-slate-600'>{d.categoryName}</p>}
          <p className='text-sm text-slate-600'>{d.summary}</p>
          {d.instructions.length > 0 && <div className='flex-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-700'><p className='mb-1 font-semibold text-slate-900'>Tasks</p><ol className='list-decimal space-y-0.5 pl-4'>{d.instructions.map((t) => <li key={t}>{t}</li>)}</ol></div>}
          <button type='button' aria-label={`Open ${d.title}`} onClick={() => go({ sim: d.id })} className={`${PRIMARY_SM} mt-auto`}>Open experiment</button>
        </li>
      ))}</ul>
    </LabPage>
  )
}

export default function MathLab({ search }: { search: MathSearch }) {
  const navigate = useNavigate(), sims = useSimulations('mathematics'), user = useAuthStore((s) => s.auth.user?.userId), key = `math-lab-last-${user ?? ''}`
  const [last, setLast] = useState(() => localStorage.getItem(key)), sim = search.sim ? findDefinition(search.sim) : null
  const go: Go = (s) => void navigate({ to: '/student/math-lab', search: s })
  const view = search.sim || search.category || search.view ? 'experiments' : 'home', current = sim?.category ?? search.category
  useEffect(() => { if (sim) { localStorage.setItem(key, sim.id); setLast(sim.id) } }, [sim, key])
  return (
    <div className='lab-theme relative flex h-svh min-h-0'>
      <LabSidebar name='Mathematics' storageKey='math-lab-menu' groups={NAV} view={view} narrow={Boolean(search.sim)} onGo={() => go({})} exitName='Lab Catalogue' onExit={() => void navigate({ to: '/student/lab-catalogue' })}
        sub={{ view: 'experiments', all: 'All experiments', total: sims.list.length, items: sims.categories, current, onPick: (category) => go({ view: 'experiments', category }) }} />
      <main className={`min-h-0 min-w-0 flex-1 bg-slate-50 ${search.sim ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        {search.sim ? <SciencePlayer key={search.sim} simId={search.sim} onBack={() => go({ view: 'experiments', category: sim?.category })} /> : view === 'home' ? <Home sims={sims} last={last} go={go} /> : <Experiments key={`${search.category}/${search.q}`} sims={sims} category={search.category} q={search.q} go={go} />}
      </main>
    </div>
  )
}
