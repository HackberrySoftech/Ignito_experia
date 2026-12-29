/** The Physics laboratory: menu, dashboard and pages. The address names the page, the branch and the open experiment. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Atom, BookOpen, Bookmark, Box, Building2, Gauge, History, Home as HomeIcon, Loader2, TestTubes } from 'lucide-react'
import { toast } from 'sonner'
import { CARD, Columns, LabEmpty, LabHome, LabPage, NextStep, NextStepLoading, SECONDARY } from '@/components/lab-shell/LabParts'
import { LabSidebar, type NavGroup } from '@/components/lab-shell/LabSidebar'
import '@/components/lab-shell/lab-shell.css'
import { physicsApi } from './api'
import { InstrumentsWorkbench } from './components/InstrumentsWorkbench'
import { MainPhysicsHall3D } from './components/LabEnvironment3D'
import { LabSimulationView } from './components/LabSimulationView'
import { ExperimentCatalogueView, LearningResourcesView, MySimulationsView, SavedExperimentsView } from './components/LabViews'
import { FallbackPhysicsSVG, isWebGLAvailable, PhysicsErrorBoundary } from './components/PhysicsErrorBoundary'
import { SimulationWorkspace } from './components/SimulationWorkspace'
import type { PhysicsCategory, PhysicsConstant, PhysicsExperimentDetail, PhysicsExperimentSummary, PhysicsInstrument, PhysicsReference, PhysicsSessionSummary, PlacedApparatus, SavedPhysicsSimulation } from './types'

export type PhysicsSearch = { view?: string; category?: string; experiment?: string; q?: string }
type Go = (s: PhysicsSearch) => void
type Launch = { params?: Record<string, number>; layout?: PlacedApparatus[] }

const NAV: NavGroup[] = [
  { items: [{ view: 'home', name: 'Dashboard', icon: HomeIcon }] },
  { name: 'Learn', icon: BookOpen, text: 'Look up the constants and the books behind every experiment.', items: [{ view: 'resources', name: 'Learning Resources', icon: BookOpen, note: 'Physical constants and references' }] },
  { name: 'Explore', icon: Box, text: 'Walk around the hall and try the measuring instruments.', items: [{ view: 'hall', name: '3D Physics Hall', icon: Building2, note: 'Every branch at its own workstation' }, { view: 'instruments', name: 'Instruments', icon: Gauge, note: 'Range, precision and calibration' }] },
  { name: 'Practise', icon: TestTubes, text: 'Set the values, run the experiment and read the measurements.', items: [{ view: 'experiments', name: 'Experiments', icon: TestTubes, note: 'All branches, from mechanics to solid state' }] },
  { name: 'You', items: [{ view: 'my-simulations', name: 'My Experiments', icon: History }, { view: 'saved', name: 'Saved Experiments', icon: Bookmark }] },
]
const VIEWS = NAV.flatMap((g) => g.items.map((n) => n.view))

/** An atom with moving electrons. They rest when the student prefers less motion. */
const Picture = () => (
  <svg viewBox='0 0 320 200' className='h-full w-full' aria-hidden='true'>
    <style>{'@media (prefers-reduced-motion: no-preference){.phys-e{animation:phys-orbit 5s linear infinite}}@keyframes phys-orbit{to{offset-distance:100%}}'}</style>
    {[0, 60, 120].map((a, i) => <g key={a} transform={`rotate(${a} 160 100)`}><ellipse cx='160' cy='100' rx='88' ry='30' fill='none' stroke='#94a3b8' strokeWidth='1.5' /><circle r='6' fill='#1d4ed8' className='phys-e' style={{ offsetPath: "path('M72 100a88 30 0 1 0 176 0a88 30 0 1 0 -176 0')", offsetDistance: `${i * 33}%`, animationDelay: `${-i * 1.6}s` }} /></g>)}
    <g><circle cx='154' cy='96' r='9' fill='#be2126' /><circle cx='167' cy='97' r='9' fill='#64748b' /><circle cx='160' cy='107' r='9' fill='#be2126' /></g>
  </svg>
)

function Home({ categories, experiments, sessions, open, go }: { categories: PhysicsCategory[]; experiments: PhysicsExperimentSummary[]; sessions: PhysicsSessionSummary[] | null; open: (id: string, launch?: Launch) => void; go: Go }) {
  const last = sessions?.[0], first = [...experiments].sort((a, b) => a.number - b.number)[0], all = { name: 'All experiments', onClick: () => go({ view: 'experiments' }) }
  return (
    <LabHome title='Physics Lab' intro='Set up an experiment, change its values and measure what happens. Every result is calculated from physical laws in SI units.' picture={<Picture />} search={{ placeholder: 'Search experiments', onSearch: (q) => go({ view: 'experiments', q: q || undefined }) }}>
      {!sessions ? <NextStepLoading /> : last ? <NextStep icon={Atom} label='Continue where you stopped' title={last.title} note={`Last opened ${new Date(last.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}`} action='Continue' onAction={() => open(last.experimentId, { params: last.parameters })} other={all} />
        : first && <NextStep icon={Atom} label='New here? Start with this experiment' title={first.title} note={first.summary} action='Start your first experiment' onAction={() => open(first.id)} other={all} />}
      <Columns groups={NAV} onGo={(view) => go({ view })} />
      <section>
        <div className='mb-2.5 flex items-baseline justify-between gap-3'><h2 className='text-sm font-semibold text-slate-900'>Experiments by branch</h2><span className='text-xs text-slate-600'>{experiments.length} experiments</span></div>
        <ul className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5'>{categories.map((c) => (
          <li key={c.id}><button type='button' onClick={() => go({ view: 'experiments', category: c.id })} className={`${CARD} h-full w-full p-3.5 text-left hover:border-primary/60`}><span className='flex items-baseline justify-between gap-2'><span className='text-sm font-medium text-slate-900'>{c.name}</span><span className='text-xs text-slate-600 tabular-nums'>{c.experimentCount}</span></span><span className='mt-1 line-clamp-2 block text-xs text-slate-600'>{c.description}</span></button></li>
        ))}</ul>
      </section>
    </LabHome>
  )
}

const Busy = ({ children }: { children: string }) => <p role='status' className='flex h-64 items-center justify-center gap-2 text-sm text-slate-600'><Loader2 className='h-5 w-5 animate-spin text-primary' />{children}</p>

export default function PhysicsVirtualLab({ search }: { search: PhysicsSearch }) {
  const navigate = useNavigate()
  const go: Go = useCallback((s) => void navigate({ to: '/student/physics-lab', search: s }), [navigate])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [categories, setCategories] = useState<PhysicsCategory[]>([]), [experiments, setExperiments] = useState<PhysicsExperimentSummary[]>([]), [instruments, setInstruments] = useState<PhysicsInstrument[]>([])
  const [constants, setConstants] = useState<PhysicsConstant[]>([]), [references, setReferences] = useState<PhysicsReference[]>([])
  const [sessions, setSessions] = useState<PhysicsSessionSummary[] | null>(null), [saved, setSaved] = useState<SavedPhysicsSimulation[]>([])
  const [detail, setDetail] = useState<PhysicsExperimentDetail | null>(null), [missing, setMissing] = useState(false), launch = useRef<Launch>({})

  const loadAll = useCallback(async () => {
    setState('loading')
    try {
      const [cats, exps, inst, cr] = await Promise.all([physicsApi.getCategories(), physicsApi.getExperiments(), physicsApi.getInstruments(), physicsApi.getConstantsAndRefs()])
      setCategories(cats); setExperiments(exps); setInstruments(inst); setConstants(cr.constants); setReferences(cr.references)
      setState('ready')
    } catch { setState('failed') }
  }, [])
  const refreshMine = useCallback(async () => {
    const [sess, sv] = await Promise.all([physicsApi.getRecentSessions().catch(() => []), physicsApi.getSavedSimulations().catch(() => [])])
    setSessions(sess); setSaved(sv)
  }, [])
  useEffect(() => { void loadAll() }, [loadAll])

  const id = search.experiment
  // The lists of the student's own work are read again whenever an experiment is closed.
  useEffect(() => { if (!id) void refreshMine() }, [id, refreshMine])
  useEffect(() => {
    let live = true
    setDetail(null); setMissing(false)
    if (id) physicsApi.getExperiment(id).then((d) => { if (live) { if (d) setDetail(d); else setMissing(true) } }, () => { if (live) setMissing(true) })
    return () => { live = false }
  }, [id])

  const open = (experiment: string, l: Launch = {}) => { launch.current = l; go({ experiment }) }
  const branch = id ? detail?.categoryId : search.category, current = categories.find((c) => c.id === branch)
  const view = id || search.category ? 'experiments' : VIEWS.includes(search.view ?? '') ? search.view! : 'home'
  const close = () => { launch.current = {}; go({ view: 'experiments', category: detail?.categoryId }) }
  const remove = async (savedId: number) => {
    try { await physicsApi.deleteSavedSimulation(savedId); setSaved((prev) => prev.filter((x) => x.id !== savedId)); toast.success('Saved experiment deleted') } catch { toast.error('The saved experiment could not be deleted.') }
  }

  const page = () => {
    if (id) {
      if (missing) return <div className='p-6'><LabEmpty>This experiment could not be opened. <button type='button' className='font-semibold text-primary underline' onClick={close}>Back to the experiments</button></LabEmpty></div>
      if (!detail) return <Busy>Opening the experiment…</Busy>
      return <div className='h-full p-3 sm:p-4'>{detail.metadata?.simId ? <LabSimulationView key={detail.id} experiment={detail} onBack={close} /> : <SimulationWorkspace key={detail.id} experiment={detail} initialParams={launch.current.params} initialLayout={launch.current.layout} onBack={close} onSaved={refreshMine} />}</div>
    }
    if (state === 'loading') return <Busy>Loading the laboratory…</Busy>
    if (state === 'failed') return <div className='p-6'><LabEmpty><p>The physics experiments could not be loaded.</p><button type='button' className={`${SECONDARY} mt-3`} onClick={() => void loadAll()}>Try again</button></LabEmpty></div>
    if (view === 'home') return <Home categories={categories} experiments={experiments} sessions={sessions} open={open} go={go} />
    if (view === 'experiments') return <LabPage title={current?.name ?? 'Experiments'} intro={current?.description ?? `${experiments.length} experiments in ${categories.length} branches of physics.`}><ExperimentCatalogueView key={`${search.category}/${search.q}`} categories={categories} experiments={experiments} category={current?.id} query={search.q} onCategory={(category) => go({ view: 'experiments', category })} onOpen={(e) => open(e)} /></LabPage>
    if (view === 'hall') {
      const flat = <FallbackPhysicsSVG title='Physics Hall' visual={{ type: 'pendulum', angleRad: 0.35 }} readings={{ branches: categories.length, simulations: experiments.length }} />
      return <LabPage title='3D Physics Hall' intro='Each workstation belongs to one branch of physics. Select one to see its experiments.'>{isWebGLAvailable() ? <PhysicsErrorBoundary fallback={flat}><MainPhysicsHall3D categories={categories} onSelectBranch={(category) => go({ view: 'experiments', category })} /></PhysicsErrorBoundary> : flat}</LabPage>
    }
    if (view === 'instruments') return <LabPage title='Instruments' intro='Choose an instrument, set a value and see how precisely it can be read.'><InstrumentsWorkbench instruments={instruments} /></LabPage>
    if (view === 'my-simulations') return <LabPage title='My experiments' intro='Experiments you have opened, newest first.'><MySimulationsView sessions={sessions ?? []} onOpen={(e, params) => open(e, { params })} /></LabPage>
    if (view === 'saved') return <LabPage title='Saved experiments' intro='Settings and apparatus you saved with a name.'><SavedExperimentsView saved={saved} onOpen={(s) => open(s.experimentId, { params: s.parameters, layout: s.apparatusLayout })} onDelete={remove} /></LabPage>
    return <LabPage title='Learning resources' intro='The constants used in the calculations, and where the physics comes from.'><LearningResourcesView constants={constants} references={references} /></LabPage>
  }
  return (
    <div className='lab-theme relative flex h-full min-h-0'>
      <LabSidebar name='Physics' storageKey='physics-lab-menu' groups={NAV} view={view} narrow={Boolean(id)} onGo={(v) => go(v === 'home' ? {} : { view: v })} exitName='My Labs' onExit={() => void navigate({ to: '/student/my-labs' })}
        sub={{ view: 'experiments', all: 'All experiments', total: experiments.length, items: categories.map((c) => ({ id: c.id, name: c.name, count: c.experimentCount })), current: branch, onPick: (category) => go({ view: 'experiments', category }) }} />
      <main className='min-h-0 min-w-0 flex-1 overflow-y-auto bg-slate-50'>{page()}</main>
    </div>
  )
}
