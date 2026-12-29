/** Dashboard: what to do next, then the three parts of the laboratory in the order a student uses them. */
import { useEffect, type ReactNode } from 'react'
import { ArrowRight, BookOpen, Box, ChevronRight, FlaskConical } from 'lucide-react'
import { Thumb } from './components/Thumb'
import { useContent, type ListOf, type OrganismRecord, type SpecimenCard } from './content'
import { DISEASES } from './diseases/catalogue'
import { LEVELS, useFlow } from './flow'
import { here, LAB_INFO, useDiseases, useInstruments, useLab } from './lab'
import { Meter } from './lessons'
import { isBlood, useOrganisms } from './organisms/list'
import { OrganismScene } from './organisms/Viewer'
import { BodyScene } from './organs/BodyScene'
import { ORGANS } from './organs/catalogue'
import { VIEW } from './organs/Libraries'
import { CLINICAL, ExperimentPicture, openExperiment, ProgressList, SearchBox } from './pages'
import { Stage } from './scene/Stage'
import { bio, useBio } from './store'
import type { View } from './types'

const INTRO = {
  human: 'Learn how the human body works: study it, look inside it, then test it yourself.',
  micro: 'Learn about bacteria, viruses, fungi and parasites: study them, look inside them, then work with them yourself.',
}
/** A slowly turning virus on the Microbiology dashboard. */
function MicrobeHero() {
  const q = useContent<{ organism: OrganismRecord }>('/organisms/coronavirus'), o = q.data?.organism
  useEffect(() => { bio().set({ spin: true, labels: false }) }, [])
  return o ? <Stage id='home-micro' home={[0, 0.35, 5.4]} min={2} max={8}><OrganismScene organism={o} structures={o.structures} /></Stage> : null
}

/** The one thing to do now: an unfinished experiment, otherwise the next lesson. */
function NextUp() {
  const f = useFlow(), go = useBio((s) => s.go), run = f.running && f.experiments.find((e) => e.slug === f.running!.experiment)
  if (!f.ready) return <div className='h-[92px] animate-pulse rounded-xl bg-slate-200/60' role='status' aria-label='Loading your progress' />
  const lesson = f.next, first = !f.rows.length && f.lessons.every((l) => l.state === 'new')
  const action = 'inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90'
  const box = 'flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm'
  if (run) return (
    <div className={box}>
      <ExperimentPicture e={run} className={`h-16 w-20 shrink-0 rounded-lg ${VIEW}`} />
      <div className='min-w-48 flex-1'><p className='text-xs text-slate-600'>Continue where you stopped</p><p className='text-base font-semibold text-slate-900'>{run.title}</p><div className='mt-1.5 flex max-w-xs items-center gap-2'><Meter done={f.percentOf(run.slug)} total={100} label={`${run.title} progress`} /><span className='shrink-0 text-xs text-slate-600 tabular-nums'>{f.percentOf(run.slug)} %</span></div></div>
      <div className='flex flex-wrap items-center gap-2'>{lesson && <button type='button' onClick={() => go('levels', lesson.topic.slug)} className='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-primary'>Next lesson</button>}<button type='button' onClick={() => openExperiment(run.slug, run.simulationType)} className={action}>Continue<ArrowRight className='h-4 w-4' /></button></div>
    </div>
  )
  if (lesson) return (
    <div className={box}>
      <span className='grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red-50 text-primary'><BookOpen className='h-5 w-5' /></span>
      <div className='min-w-48 flex-1'><p className='text-xs text-slate-600'>{first ? 'New here? Start with this lesson' : `Your next lesson, ${lesson.topic.level}`}</p><p className='text-base font-semibold text-slate-900'>{lesson.topic.title}</p><p className='text-xs text-slate-600'>{lesson.topic.description}</p></div>
      <button type='button' onClick={() => go('levels', lesson.topic.slug)} className={action}>{first ? 'Start learning' : 'Open lesson'}<ArrowRight className='h-4 w-4' /></button>
    </div>
  )
  return f.lessons.length ? <div className={box}><p className='flex-1 text-sm font-semibold text-slate-900'>All lessons are done. Repeat any of them, or try a new experiment.</p><button type='button' onClick={() => go('experiments')} className={action}>Experiments<ArrowRight className='h-4 w-4' /></button></div> : null
}

function Column({ n, icon: I, title, text, children }: { n: number; icon: typeof Box; title: string; text: string; children: ReactNode }) {
  return (
    <section className='flex flex-col rounded-xl border border-slate-200 bg-white p-4'>
      <h2 className='flex items-center gap-2.5 text-base font-semibold text-slate-900'><span className='grid h-8 w-8 place-items-center rounded-lg bg-red-50 text-primary'><I className='h-4 w-4' /></span>{n}. {title}</h2>
      <p className='mt-1.5 mb-3 text-xs leading-relaxed text-slate-600'>{text}</p>
      <ul className='space-y-1.5'>{children}</ul>
    </section>
  )
}
function Row({ k, name, note, onClick }: { k: string; name: string; note: string; onClick: () => void }) {
  return <li><button type='button' onClick={onClick} className='group flex w-full items-center gap-3 rounded-lg border border-transparent p-1.5 text-left hover:border-slate-200 hover:bg-slate-50'><Thumb k={k} alt='' className={`h-14 w-16 shrink-0 rounded-md ${VIEW}`} /><span className='min-w-0 flex-1'><span className='block text-sm font-medium text-slate-900'>{name}</span><span className='block text-xs text-slate-600'>{note}</span></span><ChevronRight className='h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary' /></button></li>
}

export function Home() {
  const lab = useLab(), human = lab === 'human', go = useBio((s) => s.go), f = useFlow(), o = useOrganisms(), sp = useContent<ListOf<SpecimenCard>>('/specimens?limit=200'), diseases = useDiseases(), tools = useInstruments()
  const own = o.items?.filter((x) => here.organism(x, lab)), slides = sp.data?.items.filter((s) => here.specimen(s, lab)).length, clinical = f.experiments.filter((e) => CLINICAL.includes(e.simulationType)).length, some = (n: number | undefined, text: string) => (n ? `${n} ${text}` : text[0].toUpperCase() + text.slice(1))
  const org = (slug: string) => (o.items ? `org:${slug}` : 'tool:petri-dish')
  const coming = f.lessons.slice(f.next ? f.lessons.indexOf(f.next) : f.lessons.length).filter((l) => l.state !== 'done').slice(0, 4)
  type R = { view: View; name: string; note: string; k: string }
  const explore: R[] = human ? [
    { view: 'body', name: 'Human Body Explorer', note: 'The whole body, layer by layer', k: 'organ:femur' },
    { view: 'organs', name: 'Organ Library', note: `${ORGANS.length} organs and tissues`, k: 'organ:heart' },
    { view: 'diseases', name: 'Organ Diseases', note: `${DISEASES.length} diseases, healthy and affected`, k: 'disease:fatty-liver' },
    { view: 'blood', name: 'Blood Cells', note: some(own?.filter(isBlood).length, 'cells and components'), k: org('normal-erythrocyte') },
    { view: 'library', name: 'Human Cells', note: some(own?.filter((x) => !isBlood(x)).length, 'cell types'), k: org('animal-cell') },
    { view: 'infections', name: 'Blood Diseases', note: some(diseases.data?.items.filter((d) => d.diseaseCategory === 'blood').length, 'diseases of the blood'), k: org('sickle-cell') },
  ] : [
    { view: 'infections', name: 'Infectious Diseases', note: some(diseases.data?.items.length, 'infections and their causes'), k: org('helicobacter-pylori') },
  ]
  const practise: R[] = [
    { view: 'experiments', name: 'Experiments', note: some(f.experiments.length - clinical, 'guided experiments'), k: human ? 'organ:kidneys' : 'tool:petri-dish' },
    { view: 'microscope', name: 'Virtual Microscope', note: some(slides, 'slides'), k: 'tool:microscope' },
    human ? { view: 'operations', name: 'Medical Operations', note: some(clinical, 'guided procedures'), k: 'disease:appendicitis' } : { view: 'staining', name: 'Staining Laboratory', note: 'Six staining methods', k: 'lab:tubes' },
    { view: 'instruments', name: 'Instruments', note: `${tools.length} tools and how to handle them`, k: human ? 'tool:scalpel' : 'tool:pipette' },
  ]
  const groups = !human && o.items ? [['bacteria', 'Bacteria', 'escherichia-coli'], ['viruses', 'Viruses', 'coronavirus'], ['fungi', 'Fungi', 'aspergillus-niger'], ['parasites', 'Parasites', 'giardia-lamblia']] : []
  return (
    <div className='h-full overflow-y-auto bg-slate-50'>
      <header className='border-b border-slate-200 bg-white'>
        <div className='grid md:grid-cols-[1.4fr_1fr]'>
          <div className='flex flex-col justify-center px-4 py-7 sm:px-6'>
            <h1 className='text-2xl leading-tight font-bold text-slate-900 lg:text-3xl'>{LAB_INFO[lab].name} Lab</h1>
            <p className='mt-2 mb-4 max-w-2xl text-sm leading-relaxed text-slate-600'>{INTRO[lab]}</p>
            <SearchBox />
          </div>
          <div className='hidden h-60 md:block'>{human ? <Stage id='home' home={[0.4, 0.25, 3.7]} target={[0, 0.05, 0]} min={1.6} max={6}><BodyScene sex='male' selected={null} onSelect={() => go('body')} /></Stage> : <MicrobeHero />}</div>
        </div>
      </header>
      <div className='space-y-6 px-4 py-6 sm:px-6'>
        {o.notReady && <p role='status' className='rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950'>{human ? 'Part of the content has not been set up on this server yet. The body, organs, organ diseases, physiology experiments, operations and instruments work without it.' : 'The microbiology content has not been set up on this server yet. An administrator needs to run the biology setup once.'}</p>}
        <NextUp />
        <div className='grid items-start gap-4 lg:grid-cols-3'>
          <Column n={1} icon={BookOpen} title='Learn' text='Short lessons. Each one leads you to a model and an experiment.'>
            {LEVELS.map((l) => { const c = f.count(l.id); return <li key={l.id}><button type='button' onClick={() => { sessionStorage.setItem('biology-level', l.id); go('levels') }} className='group block w-full rounded-lg border border-slate-200 p-3 text-left hover:border-primary/60 hover:bg-slate-50'><span className='mb-2 flex items-baseline justify-between gap-2'><span className='text-sm font-medium text-slate-900'>{l.name}</span><span className='text-xs text-slate-600 tabular-nums'>{c.done} of {c.total} lessons done</span></span><Meter {...c} label={`${l.name} lessons done`} /></button></li> })}
            {f.ready && coming.length > 0 && <li className='pt-2'><h3 className='mb-1 text-xs font-semibold text-slate-900'>Next lessons</h3><ol>{coming.map((l) => <li key={l.topic.slug}><button type='button' onClick={() => go('levels', l.topic.slug)} className='group flex w-full items-center gap-2 rounded-md px-1.5 py-2 text-left text-sm text-slate-800 hover:bg-slate-50'><span className='flex-1'>{l.topic.title}</span><ChevronRight className='h-4 w-4 shrink-0 text-slate-400 group-hover:text-primary' /></button></li>)}</ol></li>}
          </Column>
          <Column n={2} icon={Box} title='Explore' text='3D models you can turn, open and label.'>
            {groups.map(([id, name, slug]) => <Row key={id} k={`org:${slug}`} name={name} note={`${own?.filter((x) => (id === 'parasites' ? ['protozoan', 'helminth'] : [{ bacteria: 'bacterium', viruses: 'virus', fungi: 'fungus' }[id]]).includes(x.organismType)).length} models`} onClick={() => go('library', id)} />)}
            {explore.map((r) => <Row key={r.view} {...r} onClick={() => go(r.view)} />)}
          </Column>
          <Column n={3} icon={FlaskConical} title='Practise' text='Change something and watch what happens. Steps guide you.'>
            {practise.map((r) => <Row key={r.view} {...r} onClick={() => go(r.view)} />)}
          </Column>
        </div>
        {f.rows.length > 0 && <section><div className='mb-2.5 flex items-baseline justify-between'><h2 className='text-sm font-semibold text-slate-900'>Your recent experiments</h2><button type='button' onClick={() => go('saved')} className='text-xs font-semibold text-primary hover:underline'>My Progress</button></div><ProgressList limit={4} /></section>}
      </div>
    </div>
  )
}
