/** Pages built from published content: organism library, blood laboratory, infections, experiments and search. */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowRight, Check, Clock, Search, X } from 'lucide-react'
import { EXPERIMENTS, OPERATIONS } from '@biology/data/modules.js'
import { microscopeSlides } from '@biology/data/labs.js'
import { Thumb } from './components/Thumb'
import { Note } from './components/ui'
import { LEVEL_STYLE, Loading, Problem, useContent, type ExperimentCard, type Favourite, type OrganismCard, type ProgressRow } from './content'
import { findDisease } from './diseases/catalogue'
import { LEVELS, useFlow, type State } from './flow'
import { here, useDiseases, useExperiments, useInstruments, useLab, useTopics, type DiseaseCard } from './lab'
import { FieldPicture, pictureField, useSlides } from './microscope/Eyepiece'
import { BLOOD, GROUPS, isBlood, useOrganisms } from './organisms/list'
import { CARD, Page, VIEW } from './organs/Libraries'
import { ORGANS } from './organs/catalogue'
import { bio, useBio } from './store'

export const Level = ({ id }: { id: string | null }) => (id ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${LEVEL_STYLE[id] ?? 'bg-slate-100 text-slate-700'}`}>{id}</span> : null)
export function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string; n?: number }[]; onChange: (v: T) => void }) {
  return <div role='group' aria-label={label} className='flex flex-wrap gap-1.5'>{options.map((o) => <button key={o.id} type='button' aria-pressed={value === o.id} onClick={() => onChange(o.id)} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${value === o.id ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-primary/60'}`}>{o.name}{o.n !== undefined && <span className={value === o.id ? 'ml-1 text-red-100' : 'ml-1 text-slate-400'}>{o.n}</span>}</button>)}</div>
}
/** An address or old link that leads to content of the other laboratory. */
export function Elsewhere({ what }: { what: string }) {
  const lab = useLab(), go = useBio((s) => s.go)
  return <div className='grid h-full place-items-center bg-slate-50 p-6 text-center text-sm text-slate-600'><div><p>This {what} belongs to the {lab === 'human' ? 'Microbiology' : 'Human Biology'} lab.</p><button type='button' className='mt-3 font-semibold text-primary underline' onClick={() => go('home')}>Back to the dashboard</button></div></div>
}
export const Empty = ({ children }: { children: ReactNode }) => <p className='rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600'>{children}</p>

// ---- Pictures for experiment cards ----
const TOOL: Record<string, string> = { culture: 'tool:petri-dish', ast: 'tool:petri-dish', growth: 'lab:flask', biochemical: 'lab:tubes', case: 'tool:stethoscope', pcr: 'lab:dna', 'central-dogma': 'lab:dna', 'gene-expression': 'lab:dna', sequence: 'lab:dna', 'dna-extraction': 'tool:test-tube', gel: 'lab:gel', elisa: 'lab:plate', immunology: 'lab:plate', transfer: 'org:escherichia-coli' }
const SPECIAL: Record<string, string> = { 'cell-study': 'org:animal-cell', 'blood-circulation': 'organ:artery', 'nervous-system': 'organ:neuron', respiration: 'organ:alveoli', 'blood-sample': 'tool:syringe', 'wound-suturing': 'organ:skin', appendectomy: 'disease:appendicitis', 'brain-surgery': 'disease:brain-tumor', 'coronary-stent': 'disease:coronary-artery-disease', 'gallbladder-examination': 'disease:gallstones', 'kidney-stone-removal': 'disease:kidney-stones', 'lung-examination': 'disease:pneumonia', 'liver-examination': 'disease:fatty-liver', 'vessel-examination': 'disease:atherosclerosis' }
export function ExperimentPicture({ e, className }: { e: Pick<ExperimentCard, 'slug' | 'simulationType' | 'configuration'>; className: string }) {
  const q = useSlides(), c = e.configuration ?? {}, lab = useLab()
  const slug = e.simulationType === 'microscopy' ? microscopeSlides(c.specimens ?? [], lab)[0] : null, slide = slug && q.slides?.find((s) => s.slug === slug)
  if (slide) return <div className={`relative overflow-hidden ${className}`}><FieldPicture config={slide.specimenConfig} models={q.models} um={pictureField(slide.specimenConfig)} className='absolute top-[7%] left-1/2 aspect-square h-[86%] -translate-x-1/2 rounded-full ring-2 ring-slate-800' /></div>
  if (e.simulationType === 'staining' && q.ready) { const o = { gram: 'staphylococcus-aureus', 'acid-fast': 'mycobacterium-tuberculosis', simple: 'escherichia-coli', negative: 'cryptococcus-neoformans', endospore: 'bacillus-subtilis', capsule: 'streptococcus-pneumoniae-capsule' }[c.method as string] ?? 'escherichia-coli', s = q.slides?.find((x) => x.slug === `slide-${o}`); if (s) return <div className={`relative overflow-hidden ${className}`}><FieldPicture config={s.specimenConfig} models={q.models} um={26} className='absolute top-[7%] left-1/2 aspect-square h-[86%] -translate-x-1/2 rounded-full ring-2 ring-slate-800' /></div> }
  const k = SPECIAL[e.slug] ?? TOOL[e.simulationType] ?? (c.organisms?.[0] ? `org:${c.organisms[0]}` : e.simulationType === 'differential' ? 'org:neutrophil' : e.simulationType === 'pathology' ? `disease:${c.diseases[0]}` : c.organ ? `organ:${c.organ}` : 'tool:microscope')
  return <Thumb k={k} alt='' className={className} />
}
export const CLINICAL = ['operation', 'examination']
export const openExperiment = (slug: string, type?: string) => bio().go(type && CLINICAL.includes(type) ? 'operations' : 'experiments', slug)
/** Where the student stands with one experiment. */
export function StateBadge({ state, percent }: { state: State; percent: number }) {
  if (state === 'new') return null
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${state === 'done' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{state === 'done' ? <><Check className='h-3 w-3' />Done</> : `${percent} % done`}</span>
}
function ExperimentCards({ items }: { items: ExperimentCard[] }) {
  const flow = useFlow()
  return (
    <ul className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5'>{items.map((e) => (
      <li key={e.slug}><button type='button' className={CARD} onClick={() => openExperiment(e.slug, e.simulationType)}>
        <ExperimentPicture e={e} className={`h-36 w-full ${VIEW}`} />
        <div className='flex flex-1 flex-col p-3.5'><div className='flex items-start justify-between gap-2'><p className='text-sm font-semibold text-slate-900'>{e.title}</p>{flow.stateOf(e.slug) === 'new' ? <Level id={e.level} /> : <StateBadge state={flow.stateOf(e.slug)} percent={flow.percentOf(e.slug)} />}</div><p className='mt-1 flex-1 text-xs leading-relaxed text-slate-600'>{e.shortDescription}</p>
          <p className='mt-3 flex items-center gap-3 text-xs text-slate-500'><span className='inline-flex items-center gap-1'><Clock className='h-3.5 w-3.5' />{e.estimatedDuration} min</span><span>{e.steps} steps</span><span className='ml-auto inline-flex items-center gap-1 font-semibold text-primary'>{{ new: 'Start', started: 'Continue', done: 'Open again' }[flow.stateOf(e.slug)]}<ArrowRight className='h-3.5 w-3.5 transition group-hover:translate-x-0.5' /></span></p></div>
      </button></li>))}</ul>
  )
}
export function ExperimentLibrary({ kind }: { kind: 'experiments' | 'operations' }) {
  const all = useExperiments(), lab = useLab(), go = useBio((s) => s.go), [q, setQ] = useState(''), [level, setLevel] = useState('all'), [cat, setCat] = useState('all'), t = q.trim().toLowerCase(), ops = kind === 'operations'
  useOrganisms()
  const mine = useMemo(() => (all.data?.items ?? []).filter((e) => CLINICAL.includes(e.simulationType) === ops), [all.data, ops]), cats = [...new Map(mine.map((e) => [e.category, e.categoryName]))]
  const list = mine.filter((e) => (level === 'all' || e.level === level) && (cat === 'all' || e.category === cat) && (!t || `${e.title} ${e.shortDescription} ${e.categoryName}`.toLowerCase().includes(t)))
  const intro = ops ? 'Choose the right instrument for each stage and use it on the right structure. These simulations teach order and purpose. They are not clinical training.' : 'Pick an experiment and follow its steps. Change a condition and watch the model, readings and graphs respond.'
  // The physiology experiments and operations are part of the page itself and work before the database is set up.
  if (all.notReady && lab === 'human') return <Page title={ops ? 'Medical Operations' : 'Experiments'} intro={intro}><Note tone='warn'>The published catalogue is not set up on this server yet. The activities below work without it.</Note><ul className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5'>{bundled(ops).map((m) => <li key={m.id}><button type='button' className={CARD} onClick={() => go(kind, m.id)}><Thumb k={SPECIAL[m.id] ?? `organ:${m.organ}`} alt='' className={`h-36 w-full ${VIEW}`} /><div className='p-3.5'><p className='text-sm font-semibold text-slate-900'>{m.title}</p><p className='mt-1 text-xs text-slate-600'>{m.summary}</p></div></button></li>)}</ul></Page>
  return (
    <Page title={ops ? 'Medical Operations' : 'Experiments'} intro={intro} search={{ value: q, set: setQ, label: ops ? 'Search operations' : 'Search experiments' }}>
      {all.error ? <Problem what='The experiments' {...all} /> : !all.data ? <Loading what='experiments' /> : <>
        <div className='flex flex-wrap items-center gap-x-4 gap-y-2'><Chips label='Level' value={level} onChange={setLevel} options={[{ id: 'all', name: 'All levels' }, ...LEVELS.map((l) => ({ ...l, n: mine.filter((e) => e.level === l.id).length })).filter((l) => l.n)]} />{cats.length > 1 && <label className='flex items-center gap-2 text-xs text-slate-700'>Subject<select value={cat} onChange={(e) => setCat(e.target.value)} className='rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900'><option value='all'>All subjects</option>{cats.map(([id, name]) => <option key={id} value={id}>{name} ({mine.filter((e) => e.category === id).length})</option>)}</select></label>}</div>
        {list.length ? LEVELS.map((l) => { const items = list.filter((e) => e.level === l.id); return items.length > 0 && <section key={l.id}><h2 className='mb-2.5 text-base font-semibold text-slate-900'>{l.name}</h2><ExperimentCards items={items} /></section> }) : <Empty>{mine.length ? 'Nothing matches these filters.' : 'No activity has been published here yet.'}</Empty>}</>}
    </Page>
  )
}
const bundled = (ops: boolean) => (ops ? OPERATIONS : EXPERIMENTS)

// ---- Organisms ----
function OrganismCards({ items, blood }: { items: OrganismCard[]; blood?: boolean }) {
  const go = useBio((s) => s.go)
  return (
    <ul className='grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 min-[1800px]:grid-cols-8'>{items.map((o) => (
      <li key={o.slug}><button type='button' className={CARD} onClick={() => go(blood ? 'blood' : 'library', o.slug)}>
        <Thumb k={`org:${o.slug}`} alt={`3D model: ${o.scientificName}`} className={`aspect-[4/3] w-full ${VIEW}`} />
        <div className='flex-1 p-3'><p className={`text-sm leading-tight font-semibold text-slate-900 ${isBlood(o) || o.organismType === 'cell' ? '' : 'italic'}`}>{o.scientificName}</p>{o.commonName && <p className='mt-0.5 text-xs text-slate-500'>{o.commonName}</p>}<p className='mt-1.5 line-clamp-2 text-xs text-slate-600'>{o.morphology}</p></div>
      </button></li>))}</ul>
  )
}
export function OrganismLibrary({ group }: { group?: string }) {
  const lab = useLab(), human = lab === 'human', q = useOrganisms(), go = useBio((s) => s.go), [text, setText] = useState(''), [gram, setGram] = useState('all'), [sub, setSub] = useState('all'), t = text.trim().toLowerCase(), g = human ? undefined : GROUPS.find((x) => x.id === group), id = g?.id ?? 'all'
  useEffect(() => { setGram('all'); setSub('all') }, [id])
  const all = useMemo(() => (q.items ?? []).filter((o) => !isBlood(o) && here.organism(o, lab)), [q.items, lab]), inGroup = g ? all.filter((o) => g.types.includes(o.organismType)) : all, subs = [...new Map(inGroup.map((o) => [o.category, o.categoryName]))], grams = [...new Set(inGroup.map((o) => o.gramReaction).filter(Boolean))] as string[]
  const list = inGroup.filter((o) => (sub === 'all' || o.category === sub) && (gram === 'all' || o.gramReaction === gram) && (!t || `${o.scientificName} ${o.commonName ?? ''} ${o.morphology} ${o.description} ${o.categoryName}`.toLowerCase().includes(t)))
  return (
    <Page title={human ? 'Human Cells' : 'Microorganism Library'} intro={`Open a model to rotate it, look inside, name its structures and compare it with another ${human ? 'cell' : 'organism'}. Models are illustrative unless a page says otherwise.`} search={{ value: text, set: setText, label: human ? 'Search cells' : 'Search organisms' }}>
      {q.error ? <Problem what='The organisms' {...q} /> : !q.items ? <Loading what='organisms' /> : <>
        {!human && <div className='space-y-2'><Chips label='Group' value={id} onChange={(v) => go('library', v === 'all' ? undefined : v)} options={[{ id: 'all', name: 'All', n: all.length }, ...GROUPS.map((x) => ({ id: x.id, name: x.name, n: all.filter((o) => x.types.includes(o.organismType)).length })).filter((x) => x.n)]} />
          {g && subs.length > 1 && <Chips label='Shape or class' value={sub} onChange={setSub} options={[{ id: 'all', name: 'All shapes' }, ...subs.map(([i, name]) => ({ id: i, name, n: inGroup.filter((o) => o.category === i).length }))]} />}
          {g?.id === 'bacteria' && grams.length > 1 && <label className='flex items-center gap-2 text-xs text-slate-600'>Gram reaction<select value={gram} onChange={(e) => setGram(e.target.value)} className='rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900'><option value='all'>Any</option>{grams.map((x) => <option key={x}>{x}</option>)}</select></label>}</div>}
        {list.length === 0 && <Empty>{human ? 'No cell matches this search.' : 'No organism matches these filters.'}</Empty>}
        {[...new Map(list.map((o) => [o.category, o.categoryName]))].map(([c, name]) => <section key={c}><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>{name}</h2><OrganismCards items={list.filter((o) => o.category === c)} /></section>)}</>}
    </Page>
  )
}
export function BloodLibrary() {
  const q = useOrganisms(), ex = useExperiments(), slides = useSlides(), go = useBio((s) => s.go), all = (q.items ?? []).filter(isBlood), smears = slides.slides?.filter((s) => ['blood', 'platelets'].includes(s.specimenType)) ?? []
  const work = ex.data?.items.filter((e) => e.category === 'blood-cell-laboratory' || ['differential'].includes(e.simulationType) || e.slug === 'advanced-hematology') ?? []
  return (
    <Page title='Blood Cell Laboratory' intro='Study red cells, white cells, platelets and blood components in 3D, then examine synthetic smears under the microscope.'>
      {q.error ? <Problem what='The blood cells' {...q} /> : !q.items ? <Loading what='blood cells' /> : <>
        {work.length > 0 && <section><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>Smear simulation and cell counting</h2><ExperimentCards items={work} /></section>}
        {smears.length > 0 && <section><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>Blood smears</h2><ul className='flex gap-3 overflow-x-auto pb-2'>{smears.map((s) => <li key={s.slug} className='w-32 shrink-0'><button type='button' title={s.description} onClick={() => { sessionStorage.setItem('biology-slide', s.slug); go('microscope') }} className='group w-full text-center'><FieldPicture config={s.specimenConfig} models={slides.models} um={70} className='aspect-square w-full rounded-full ring-4 ring-slate-800 transition group-hover:ring-primary' /><span className='mt-2 block text-xs font-medium text-slate-800'>{s.name}</span></button></li>)}</ul></section>}
        {BLOOD.map((c) => { const items = all.filter((o) => o.category === c); return items.length > 0 && <section key={c}><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>{items[0].categoryName}</h2><OrganismCards items={items} blood /></section> })}</>}
    </Page>
  )
}

// ---- Infectious and blood diseases ----
export interface DiseaseRecord extends DiseaseCard { transmissionOverview: string | null; pathophysiology: string | null; diagnosticConcepts: string | null; prevention: string | null; states: { organ: string }[]; organisms: { slug: string; scientificName: string; commonName: string | null; organismType: string }[] }
const KINDS = [{ id: 'bacterial', name: 'Bacterial' }, { id: 'viral', name: 'Viral' }, { id: 'fungal', name: 'Fungal' }, { id: 'parasitic', name: 'Parasitic' }, { id: 'blood', name: 'Blood' }]
export function InfectionLibrary() {
  const all = useDiseases(), blood = useLab() === 'human', go = useBio((s) => s.go), [q, setQ] = useState(''), [kind, setKind] = useState('all'), t = q.trim().toLowerCase(), mine = (all.data?.items ?? []).filter((d) => (d.diseaseCategory === 'blood') === blood && KINDS.some((k) => k.id === d.diseaseCategory))
  const list = mine.filter((d) => (kind === 'all' || d.diseaseCategory === kind) && (!t || `${d.name} ${d.description} ${(d.symptomsOverview ?? []).join(' ')}`.toLowerCase().includes(t)))
  return (
    <Page title={blood ? 'Blood Diseases' : 'Infectious Diseases'} intro={`${blood ? 'See how a disease changes the blood cells and what that does in the body.' : 'See which organism causes a disease, how it spreads and what it does.'} General education only, not medical advice.`} search={{ value: q, set: setQ, label: 'Search diseases or symptoms' }}>
      {all.error ? <Problem what='The diseases' {...all} /> : !all.data ? <Loading what='diseases' /> : <>
        {!blood && <Chips label='Cause' value={kind} onChange={setKind} options={[{ id: 'all', name: 'All', n: mine.length }, ...KINDS.filter((k) => k.id !== 'blood').map((k) => ({ ...k, n: mine.filter((d) => d.diseaseCategory === k.id).length }))]} />}
        {list.length ? <ul className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5'>{list.map((d) => <li key={d.slug}><button type='button' className={`${CARD} p-4`} onClick={() => go('infections', d.slug)}><span className='flex items-start justify-between gap-2'><span className='text-sm font-semibold text-slate-900'>{d.name}</span><span className='rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700'>{KINDS.find((k) => k.id === d.diseaseCategory)?.name}</span></span><span className='mt-1 text-xs leading-relaxed text-slate-600'>{d.description}</span></button></li>)}</ul> : <Empty>No disease matches these filters.</Empty>}</>}
    </Page>
  )
}

// ---- Search ----
export function SearchBox() {
  const [text, setText] = useState(''), go = useBio((s) => s.go), t = text.trim().toLowerCase(), lab = useLab(), o = useOrganisms(), ex = useExperiments(), topics = useTopics(), diseases = useDiseases(), tools = useInstruments()
  const has = (...words: (string | null | undefined)[]) => words.some((w) => w?.toLowerCase().includes(t)), found = !o.items && !ex.data && !topics.data ? null : true, error = o.error && ex.error ? 'Search needs the published content, which could not be loaded.' : ''
  const groups: { name: string; items: { key: string; name: string; note?: string; open: () => void }[] }[] = t.length < 2 ? [] : [
    { name: lab === 'human' ? 'Cells' : 'Organisms', items: (o.items ?? []).filter((x) => here.organism(x, lab) && has(x.scientificName, x.commonName, x.categoryName)).map((x) => ({ key: x.slug, name: x.scientificName, note: x.commonName ?? undefined, open: () => go(isBlood(x) ? 'blood' : 'library', x.slug) })) },
    { name: 'Organs', items: lab === 'human' ? ORGANS.filter((x) => has(x.name)).map((x) => ({ key: x.id, name: x.name, open: () => go('organs', x.id) })) : [] },
    { name: 'Diseases', items: (diseases.data?.items ?? []).filter((x) => has(x.name, ...(x.symptomsOverview ?? []))).map((x) => ({ key: x.slug, name: x.name, open: () => { const d = lab === 'human' && findDisease(x.slug); if (d) go('diseases', d.organ, d.id); else go('infections', x.slug) } })) },
    { name: 'Experiments', items: (ex.data?.items ?? []).filter((x) => has(x.title, x.shortDescription)).map((x) => ({ key: x.slug, name: x.title, open: () => openExperiment(x.slug, x.simulationType) })) },
    { name: 'Lessons', items: (topics.data?.items ?? []).filter((x) => has(x.title, x.description)).map((x) => ({ key: x.slug, name: x.title, open: () => go('levels', x.slug) })) },
    { name: 'Instruments', items: tools.filter((x) => has(x.name)).map((x) => ({ key: x.id, name: x.name, open: () => go('instruments', x.id) })) },
  ].filter((g) => g.items.length)
  return (
    <div className='relative max-w-lg'>
      <Search className='absolute top-3 left-3 h-4 w-4 text-slate-400' /><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} aria-label='Search the laboratory' placeholder={lab === 'human' ? 'Search organs, cells, diseases, experiments…' : 'Search organisms, infections, experiments…'} className='w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-9 pl-9 text-sm focus:border-primary focus:outline-none' />
      {text && <button type='button' aria-label='Clear search' onClick={() => setText('')} className='absolute top-2.5 right-2.5 rounded p-0.5 text-slate-500 hover:bg-slate-100'><X className='h-4 w-4' /></button>}
      {t.length >= 2 && (found || error) && <div className='absolute inset-x-0 top-full z-30 mt-1.5 max-h-96 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2 shadow-lg'>
        {error ? <p className='p-2 text-xs text-amber-800'>{error}</p> : groups.length ? groups.map((g) => <div key={g.name} className='mb-1'><p className='px-2 py-1 text-[11px] font-semibold text-slate-500'>{g.name}</p>{g.items.slice(0, 6).map((x) => <button key={x.key} type='button' onClick={x.open} className='flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left text-sm text-slate-900 hover:bg-red-50'>{x.name}{x.note && <span className='text-xs text-slate-500'>{x.note}</span>}</button>)}</div>) : <p className='p-2 text-xs text-slate-600'>Nothing found for “{t}”.</p>}
      </div>}
    </div>
  )
}

// ---- Progress and favourites ----
export function ProgressList({ limit }: { limit?: number }) {
  const q = useContent<{ progress: ProgressRow[] }>('/progress'), ex = useExperiments(), rows = (q.data?.progress ?? []).filter((r) => ex.data?.items.some((e) => e.slug === r.experiment)).slice(0, limit)
  if (q.notReady) return <p className='text-xs text-slate-500'>Progress is stored once the biology tables exist on the server.</p>
  if (q.error) return <p className='text-xs text-amber-800'>{q.error}</p>
  if (!rows.length) return limit ? null : <Empty>No experiment started yet. Your completed steps will appear here.</Empty>
  return <ul className='grid gap-2 sm:grid-cols-2 xl:grid-cols-4'>{rows.map((r) => <li key={r.experiment}><button type='button' onClick={() => openExperiment(r.experiment, r.simulationType)} className={`${CARD} px-4 py-3`}><span className='flex items-center justify-between gap-3'><span className='text-sm font-medium text-slate-900'>{r.title}</span><span className='text-xs text-slate-500 tabular-nums'>{r.status === 'completed' ? 'All steps done' : `${Math.round(r.percent)} %`}</span></span><span className='mt-2 block h-1 w-full overflow-hidden rounded bg-slate-100'><span className='block h-full bg-primary' style={{ width: `${r.percent}%` }} /></span></button></li>)}</ul>
}
export function FavouriteList() {
  const q = useContent<{ favourites: Favourite[] }>('/favourites'), o = useOrganisms(), ex = useExperiments(), topics = useTopics(), diseases = useDiseases(), lab = useLab(), go = useBio((s) => s.go)
  const rows = (q.data?.favourites ?? []).filter((f) => f.type === 'organism' ? o.items?.some((x) => x.slug === f.slug && here.organism(x, lab)) : f.type === 'experiment' ? ex.data?.items.some((x) => x.slug === f.slug) : f.type === 'topic' ? topics.data?.items.some((x) => x.slug === f.slug) : f.type === 'disease' ? diseases.data?.items.some((x) => x.slug === f.slug) : lab === 'human')
  if (q.error) return <p className='text-xs text-amber-800'>{q.notReady ? 'Favourites are stored once the biology tables exist on the server.' : q.error}</p>
  if (!rows.length) return <p className='text-sm text-slate-600'>No favourites yet. Use the heart on a model, topic or experiment.</p>
  const open = (f: Favourite) => { if (f.type === 'organism') { const x = o.items?.find((y) => y.slug === f.slug); go(x && isBlood(x) ? 'blood' : 'library', f.slug) } else if (f.type === 'experiment') openExperiment(f.slug, ex.data?.items.find((y) => y.slug === f.slug)?.simulationType); else if (f.type === 'topic') go('levels', f.slug); else if (f.type === 'organ') go('organs', f.slug); else if (f.type === 'disease') { const d = lab === 'human' && findDisease(f.slug); if (d) go('diseases', d.organ, d.id); else go('infections', f.slug) } }
  return <div className='flex flex-wrap gap-2'>{rows.map((f) => <button key={`${f.type}${f.slug}`} type='button' onClick={() => open(f)} className='rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-primary'>{f.name}<span className='ml-1.5 text-slate-400 capitalize'>{f.type}</span></button>)}</div>
}
