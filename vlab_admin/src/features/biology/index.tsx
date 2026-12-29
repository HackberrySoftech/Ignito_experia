/** The Human Biology and Microbiology laboratories: navigation and pages. The route supplies the laboratory and the current view. */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Activity, ArrowLeft, Bone, Bug, CircleDot, Droplets, FlaskConical, FolderOpen, GraduationCap, HeartPulse, Home as HomeIcon, Menu, Microscope, PanelLeftClose, PanelLeftOpen, Paintbrush, PersonStanding, Scissors, Stethoscope, Biohazard, X } from 'lucide-react'
import { viewInLab } from '@biology/data/labs.js'
import { findModule } from '@biology/data/modules.js'
import { ThumbStudio } from './components/Thumb'
import { Bullets, Section } from './components/ui'
import { Loading, Problem, useContent, type ExperimentRecord } from './content'
import { findDisease } from './diseases/catalogue'
import { BUNDLED, moduleFor } from './experiments'
import type { LabModule } from './experiments/run'
import { stainingModule } from './experiments/Staining'
import { Home } from './Home'
import { BenchPanel, BenchScene, instrument, openBench, useBench } from './instruments/Bench'
import { microscopeModule } from './microscope/Microscope'
import { useSlides } from './microscope/Eyepiece'
import { LessonBar, LevelsPage, TopicPage } from './lessons'
import { here, LAB_INFO, useInstruments, useLab, type Lab } from './lab'
import { GROUPS } from './organisms/list'
import { OrganismPage } from './organisms/OrganismPage'
import { ModelButtons, nameOf, OrganismScene, StructureList } from './organisms/Viewer'
import { BodyScene } from './organs/BodyScene'
import { findOrgan, MODELS } from './organs/catalogue'
import { DiseaseLibrary, InstrumentLibrary, OrganLibrary } from './organs/Libraries'
import { OrganScene } from './organs/OrganScene'
import { BloodLibrary, Elsewhere, ExperimentLibrary, InfectionLibrary, OrganismLibrary, type DiseaseRecord } from './pages'
import { BodyPanel, DiseasePanel, Head, LogPanel, OrganPanel, Text } from './panels'
import { FavouriteButton, RunView } from './RunView'
import { SavedPage } from './Saved'
import { ToolTray } from './scene/tools'
import { bio, runtime, useBio, type LogEntry } from './store'
import type { OrganismRecord } from './content'
import type { View } from './types'
import { Workspace, type Panel } from './Workspace'

type Item = { view: View; name: string; icon: typeof HomeIcon }
/** The menu follows the dashboard: learn, explore, practise. */
const NAV: { name?: string; items: Item[] }[] = [
  { items: [{ view: 'home', name: 'Dashboard', icon: HomeIcon }] },
  { name: 'Learn', items: [{ view: 'levels', name: 'Lessons', icon: GraduationCap }] },
  { name: 'Explore', items: [{ view: 'body', name: 'Human Body Explorer', icon: PersonStanding }, { view: 'organs', name: 'Organ Library', icon: Bone }, { view: 'diseases', name: 'Organ Diseases', icon: HeartPulse }, { view: 'blood', name: 'Blood Cells', icon: Droplets }, { view: 'library', name: 'Microorganisms', icon: Bug }, { view: 'infections', name: 'Infectious Diseases', icon: Biohazard }] },
  { name: 'Practise', items: [{ view: 'experiments', name: 'Experiments', icon: FlaskConical }, { view: 'microscope', name: 'Virtual Microscope', icon: Microscope }, { view: 'staining', name: 'Staining Laboratory', icon: Paintbrush }, { view: 'operations', name: 'Medical Operations', icon: Scissors }, { view: 'instruments', name: 'Instruments', icon: Stethoscope }] },
  { name: 'You', items: [{ view: 'saved', name: 'My Progress', icon: FolderOpen }] },
]
/** Human Biology uses two of the shared sections under its own name. */
const HUMAN_NAMES: Partial<Record<View, string>> = { library: 'Human Cells', infections: 'Blood Diseases' }
const navOf = (lab: Lab) => NAV.map((g) => ({ name: g.name, items: g.items.filter((n) => viewInLab(n.view, lab)).map((n) => ({ ...n, name: (lab === 'human' && HUMAN_NAMES[n.view]) || n.name, icon: lab === 'human' && n.view === 'library' ? CircleDot : lab === 'human' && n.view === 'infections' ? Activity : n.icon })) })).filter((g) => g.items.length)

function BodyView() {
  const [sex, setSex] = useState<'male' | 'female'>('male'), structure = useBio((s) => s.structure)
  return <Workspace title={sex === 'male' ? 'Human Body Explorer: male' : 'Human Body Explorer: female'} crumb='Human anatomy' stage={{ id: 'body', home: [0, 0.2, 3.9], min: 0.7 }} bar={{ tools: true, canExplode: true }}
    scene={<BodyScene sex={sex} selected={structure} onSelect={(id) => { bio().set({ structure: id, tab: 'overview' }); bio().addLog(`Selected ${id === 'skin' ? 'Skin' : id.replace(/-/g, ' ')}`) }} />}
    panels={[{ id: 'overview', name: 'Overview', body: <BodyPanel sex={sex} setSex={(s) => { setSex(s); bio().addLog(`${s === 'male' ? 'Male' : 'Female'} body shown`) }} /> }, { id: 'observations', name: 'Log', body: <LogPanel /> }]} />
}
function OrganView({ id, disease }: { id: string; disease?: string }) {
  const organ = findOrgan(id)!, compare = useBio((s) => s.compare), go = useBio((s) => s.go), both = Boolean(disease) && compare === 'both', src = organ.source
  const parts = src.type === 'glb' && !src.only ? MODELS.find((m) => m.file === src.file)?.meshes.length ?? 1 : 1
  const panels: Panel[] = [{ id: 'overview', name: 'Overview', body: <OrganPanel organ={organ} /> }]
  if (disease) panels.push({ id: 'disease', name: 'Disease', body: <DiseasePanel id={disease} /> })
  panels.push({ id: 'observations', name: 'Log', body: <LogPanel /> })
  return <Workspace title={disease ? findDisease(disease)!.name : organ.name} crumb={disease ? 'Organ Diseases' : 'Organ Library'} onBack={() => go(disease ? 'diseases' : 'organs')} actions={<FavouriteButton type={disease ? 'disease' : 'organ'} slug={disease ?? id} />} stage={{ id: `organ-${id}`, home: src.type === 'missing' ? [0, 0.2, 3.9] : both ? [0, 0.3, 7.2] : [0, 0.3, 5.2], target: [0, disease ? -0.05 : 0, 0] }}
    bar={{ tools: src.type === 'glb' || src.type === 'body', canExplode: parts > 1 && !both }} scene={<OrganScene organ={organ} diseaseId={disease} />} panels={panels} />
}
/** An infection: the organ change where one is modelled, otherwise the organism that causes it. */
function InfectionView({ slug }: { slug: string }) {
  const q = useContent<{ disease: DiseaseRecord }>(`/diseases/${encodeURIComponent(slug)}`), d = q.data?.disease, [shown, setShown] = useState(''), go = useBio((s) => s.go), lab = useLab(), organ = lab === 'human' ? findDisease(slug) : null
  const first = shown || d?.organisms[0]?.slug || '', o = useContent<{ organism: OrganismRecord }>(first ? `/organisms/${first}` : null), organism = o.data?.organism, showOrgan = Boolean(organ) && (!first || shown === 'organ')
  useEffect(() => { if (organ) setShown('organ') }, [slug])
  if (q.error) return <Problem what='This disease' {...q} />
  if (!d) return <Loading what='disease' />
  if (!here.disease({ diseaseCategory: d.diseaseCategory, organ: d.organ ?? d.states?.[0]?.organ ?? null }, lab)) return <Elsewhere what='disease' />
  const about = <>
    <Head title={d.name} sub={`${d.diseaseCategory[0].toUpperCase()}${d.diseaseCategory.slice(1)} disease`} /><Text>{d.description}</Text>
    {(d.organisms.length > 0 || organ) && <Section title='Show in 3D'><div className='flex flex-wrap gap-1.5'>{[...(organ ? [{ slug: 'organ', name: `Affected ${findOrgan(organ.organ)!.name.toLowerCase()}` }] : []), ...d.organisms.map((x) => ({ slug: x.slug, name: nameOf(x) }))].map((x) => { const on = x.slug === 'organ' ? showOrgan : !showOrgan && first === x.slug; return <button key={x.slug} type='button' aria-pressed={on} onClick={() => { setShown(x.slug); bio().resetViewer() }} className={`rounded-full border px-2.5 py-1 text-xs font-medium ${on ? 'border-primary bg-primary text-white' : 'border-slate-200 hover:border-primary'}`}>{x.name}</button> })}</div></Section>}
    {!!d.symptomsOverview?.length && <Section title='Signs and symptoms'><Bullets items={d.symptomsOverview} /></Section>}
    {([['How it spreads', d.transmissionOverview], ['What happens in the body', d.pathophysiology], ['How it is recognised', d.diagnosticConcepts], ['Prevention', d.prevention]] as const).map(([k, v]) => v && <Section key={k} title={k}><Text>{v}</Text></Section>)}
    {!showOrgan && organism && <button type='button' onClick={() => go(organism.organismType === 'blood-cell' ? 'blood' : 'library', organism.slug)} className='text-xs font-semibold text-primary underline'>Open the full page of {nameOf(organism)}</button>}
    <p className='text-[11px] text-slate-500'>General education only. This is not medical advice.</p>
  </>
  const head = { title: d.name, crumb: lab === 'human' ? 'Blood Diseases' : 'Infectious Diseases', onBack: () => go('infections'), actions: <FavouriteButton type='disease' slug={slug} /> }
  if (organ && showOrgan) return <Workspace {...head} stage={{ id: `inf-${slug}`, home: [0, 0.3, 7.2] }} scene={<OrganScene organ={findOrgan(organ.organ)!} diseaseId={slug} />} panels={[{ id: 'overview', name: 'Overview', body: about }, { id: 'disease', name: 'Model', body: <DiseasePanel id={slug} /> }]} />
  return <Workspace {...head} bar={{ cut: true }} bottom={organism && <ModelButtons />} stage={{ id: `inf-${first}`, home: [0, 0.45, 5.3] }} scene={organism && <OrganismScene organism={organism} structures={organism.structures} />} view={!first ? <div className='grid h-full place-items-center p-8 text-center text-sm text-slate-600'>No single organism or organ model belongs to this disease.</div> : !organism ? <Loading what='model' /> : undefined}
    panels={[{ id: 'overview', name: 'Overview', body: about }, ...(organism ? [{ id: 'disease' as const, name: 'Structures', body: <StructureList structures={organism.structures} /> }] : [])]} />
}
function BenchView({ id }: { id: string }) {
  const mode = useBench((s) => s.mode), go = useBio((s) => s.go), tools = useInstruments()
  return <Workspace title={instrument(id)!.name} crumb='Instruments' onBack={() => go('instruments')} stage={{ id: `bench-${mode}-${mode === 'try' ? instrument(id)!.demo.organ : id}` }} scene={<BenchScene id={id} />} bottom={mode === 'try' && <ToolTray tools={tools} />}
    panels={[{ id: 'overview', name: 'Overview', body: <BenchPanel id={id} /> }, { id: 'observations', name: 'Log', body: <LogPanel /> }]} />
}

/** Runs a published experiment. The bundled ones also run while the server has no biology tables. */
function ActivityView({ id, view }: { id: string; view: 'experiments' | 'operations' }) {
  const q = useContent<{ experiment: ExperimentRecord }>(`/experiments/${encodeURIComponent(id)}`), lab = useLab(), back = { view: view as View, name: view === 'operations' ? 'Medical Operations' : 'Experiments' }, record = q.data?.experiment ?? null
  const module = useMemo(() => (record ? moduleFor(record) : q.notReady ? BUNDLED[id] ?? null : null), [record, q.notReady, id])
  if (record ? !here.experiment(record, lab) : q.notReady && lab === 'micro' && BUNDLED[id]) return <Elsewhere what='experiment' />
  if (module) return <RunView key={id} id={id} module={module} title={record?.title ?? findModule(id)?.title ?? id} record={record} back={back} />
  if (q.error) return <Problem what='This experiment' {...q} />
  if (record) return <div className='grid h-full place-items-center p-6 text-center text-sm text-slate-700'><div><p>This experiment uses a simulation type that this version of the laboratory does not have: {record.simulation?.template ?? record.simulationType}.</p><button type='button' className='mt-3 font-semibold text-primary underline' onClick={() => bio().go(view)}>Back to the list</button></div></div>
  return <Loading what='experiment' />
}
let microscope: LabModule | null = null, staining: LabModule | null = null
/** The free microscope. Another page can leave a slide for it. */
function MicroscopeView() {
  const [module] = useState(() => (microscope ??= microscopeModule())), { slides } = useSlides(), run = useBio((s) => s.run?.id)
  useEffect(() => { const slug = sessionStorage.getItem('biology-slide'); if (!slug || !slides || run !== 'microscope' || !runtime.sim) return; sessionStorage.removeItem('biology-slide'); if (slides.some((s) => s.slug === slug)) { Object.assign(runtime.sim, { slide: slug, z: 0, x: 40, y: 60 }); bio().setParam({ objective: slides.find((s) => s.slug === slug)!.specimenType === 'bacteria' ? 100 : 40 }); runtime.sim.oil = true; bio().addLog('Slide placed on the stage') } }, [slides, run])
  return <RunView id='microscope' module={module} title='Virtual Microscope' />
}
function StainingView() {
  const [module] = useState(() => (staining ??= stainingModule())), run = useBio((s) => s.run?.id)
  useEffect(() => { const m = sessionStorage.getItem('biology-stain'); if (m && run === 'staining-lab') { sessionStorage.removeItem('biology-stain'); bio().setParam({ method: m }) } }, [run])
  return <RunView id='staining-lab' module={module} title='Staining Laboratory' />
}

/** The latest result, where the student is looking. */
function Feedback() {
  const last = useBio((s): LogEntry | undefined => s.log[s.log.length - 1]), [shown, setShown] = useState<LogEntry | undefined>(undefined)
  useEffect(() => { if (!last || last.kind === 'info') return; setShown(last); const t = setTimeout(() => setShown(undefined), 6500); return () => clearTimeout(t) }, [last])
  return shown ? <div role='status' className={`pointer-events-none absolute top-28 left-1/3 z-40 max-w-sm -translate-x-1/3 rounded-lg px-4 py-2.5 text-center text-xs font-medium shadow-lg ${shown.kind === 'warn' ? 'bg-amber-100 text-amber-950' : 'bg-emerald-100 text-emerald-950'}`}>{shown.text}</div> : null
}

export default function BiologyLab({ lab, view, id, disease, onGo, onExit }: { lab: Lab; view: View; id?: string; disease?: string; onGo: (view: View, id?: string, disease?: string) => void; onExit: () => void }) {
  const key = `${view}/${id ?? ''}/${disease ?? ''}`, [ready, setReady] = useState(''), [menu, setMenu] = useState(false), unfolded = useBio((s) => s.nav), set = useBio((s) => s.set)
  // Models and experiments need the width: there the menu is icons only and its names open over the page.
  const bench = ['body', 'microscope', 'staining'].includes(view) || Boolean(disease) || (Boolean(id) && view !== 'levels' && !(view === 'library' && GROUPS.some((g) => g.id === id))), nav = unfolded && !bench
  useEffect(() => {
    // Each view starts clean. Experiments set up their own log in startRun.
    useBio.setState({ lab, go: onGo })
    runtime.started = Date.now()
    bio().set({ structure: null, hidden: [], explode: 0, mode: 'normal', spin: false, xray: view === 'home' || view === 'body', labels: true, section: { on: false, axis: 'z', pos: 0 }, severity: 0.8, compare: 'both', tool: null, log: [], tab: disease ? 'disease' : ['experiments', 'microscope', 'staining'].includes(view) ? 'experiment' : view === 'operations' ? 'procedure' : 'overview' })
    if (view === 'instruments' && id && instrument(id)) openBench(id, 'inspect')
    setReady(key)
  }, [key])
  useEffect(() => { useBio.setState({ go: onGo }) }, [onGo])
  const missing = (what: string) => <div className='grid h-full place-items-center bg-slate-50 p-6 text-center text-sm text-slate-600'><div><p>{what} was not found.</p><button type='button' className='mt-3 font-semibold text-primary underline' onClick={() => onGo(view)}>Back to the list</button></div></div>
  let page: ReactNode
  if (ready !== key) page = <div className='h-full bg-slate-50' />
  else if (!viewInLab(view, lab)) page = <Elsewhere what='page' />
  else if (view === 'levels') page = id ? <TopicPage key={id} slug={id} /> : <LevelsPage />
  else if (view === 'body') page = <BodyView />
  else if (view === 'organs') page = !id ? <OrganLibrary /> : findOrgan(id) ? <OrganView key={id} id={id} /> : missing('This organ')
  else if (view === 'diseases') { const d = findDisease(disease); page = !disease ? <DiseaseLibrary /> : d ? <OrganView key={disease} id={d.organ} disease={disease} /> : missing('This disease') }
  else if (view === 'library') page = !id || GROUPS.some((g) => g.id === id) ? <OrganismLibrary group={id} /> : <OrganismPage key={id} slug={id} />
  else if (view === 'blood') page = id ? <OrganismPage key={id} slug={id} blood /> : <BloodLibrary />
  else if (view === 'infections') page = id ? <InfectionView key={id} slug={id} /> : <InfectionLibrary />
  else if (view === 'microscope') page = <MicroscopeView />
  else if (view === 'staining') page = <StainingView />
  else if (view === 'experiments' || view === 'operations') page = id ? <ActivityView key={id} id={id} view={view} /> : <ExperimentLibrary key={view} kind={view} />
  else if (view === 'instruments') page = !id ? <InstrumentLibrary /> : instrument(id) ? <BenchView key={id} id={id} /> : missing('This instrument')
  else if (view === 'saved') page = <SavedPage />
  else page = <Home />
  // Wide screens show names beside the icons. Small screens show icons, and the menu button opens the names over the page.
  const text = menu ? 'inline' : nav ? 'hidden lg:inline' : 'hidden', head = menu ? 'block' : nav ? 'hidden lg:block' : 'hidden'
  const visit = (v: View) => { set({ lesson: null }); setMenu(false); onGo(v) }
  return (
    <div className='relative flex h-full min-h-0 bg-white text-slate-900' onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
      {menu && <><div className='w-14 shrink-0' /><button type='button' aria-label='Close the menu' onClick={() => setMenu(false)} className='absolute inset-0 z-40 bg-slate-950/40' /></>}
      <nav aria-label={LAB_INFO[lab].name} className={`flex shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white py-3 ${menu ? 'absolute inset-y-0 left-0 z-50 w-64 shadow-xl' : `w-14 ${nav ? 'lg:w-56' : ''}`}`}>
        <button type='button' aria-expanded={menu} aria-label={menu ? 'Close the menu' : 'Open the menu'} onClick={() => setMenu(!menu)} className={`mx-2 mb-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 ${menu ? '' : 'lg:hidden'}`}>{menu ? <X className='h-4 w-4' /> : <Menu className='h-4 w-4' />}{menu && 'Close menu'}</button>
        <div className='mx-2 mb-1 flex items-center justify-between'><button type='button' onClick={onExit} title='Back to Lab Catalogue' className='flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100'><ArrowLeft className='h-4 w-4 shrink-0' /><span className={text}>Lab Catalogue</span></button>{nav && !menu && <button type='button' aria-label='Fold the menu' title='Fold the menu' onClick={() => set({ nav: false })} className='hidden rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:block'><PanelLeftClose className='h-4 w-4' /></button>}</div>
        {!nav && !menu && <button type='button' aria-label='Open the menu' title='Open the menu' onClick={() => (bench ? setMenu(true) : set({ nav: true }))} className='mx-2 hidden rounded-md px-2.5 py-2 text-slate-500 hover:bg-slate-100 lg:block'><PanelLeftOpen className='h-4 w-4' /></button>}
        <p className={`mx-4 my-2 text-base leading-tight font-semibold ${head}`}>{LAB_INFO[lab].name}</p>
        {navOf(lab).map((g, i) => <div key={i} className='mt-1.5 border-t border-slate-100 pt-1.5'>{g.name && <p className={`mx-4 pt-1 pb-0.5 text-xs font-semibold text-slate-500 ${head}`}>{g.name}</p>}{g.items.map((n) => <button key={n.view} type='button' title={n.name} aria-label={n.name} aria-current={view === n.view ? 'page' : undefined} onClick={() => visit(n.view)} className={`mx-2 my-px flex w-[calc(100%-1rem)] items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium ${view === n.view ? 'bg-red-50 text-primary' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'}`}><n.icon className='h-4 w-4 shrink-0' /><span className={text}>{n.name}</span></button>)}</div>)}
      </nav>
      <main className='relative flex min-w-0 flex-1 flex-col'><LessonBar view={view} id={id} /><div className='min-h-0 flex-1'>{page}</div><Feedback /></main>
      <ThumbStudio />
    </div>
  )
}
