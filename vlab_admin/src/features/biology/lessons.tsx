/** Lessons: the list by level, one lesson as Read, Explore, Practise, and the bar that leads through its activities. */
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Box, Check, FlaskConical, X } from 'lucide-react'
import { Thumb } from './components/Thumb'
import { Bullets, Button, Note } from './components/ui'
import { Loading, Problem, useContent, type TopicRecord } from './content'
import { isActivity, isPractice, LEVELS, LINK_VIEWS, markOpened, useFlow, type Lesson, type State, type TopicLink } from './flow'
import { here, useLab, useTopics } from './lab'
import { GROUPS, isBlood, useOrganisms } from './organisms/list'
import { nameOf } from './organisms/Viewer'
import { findOrgan } from './organs/catalogue'
import { CARD, Page, VIEW } from './organs/Libraries'
import { Elsewhere, Empty, ExperimentPicture, Level, StateBadge } from './pages'
import { FavouriteButton } from './RunView'
import { bio, useBio, type LessonStep } from './store'
import type { View } from './types'

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
export function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  return <span role='progressbar' aria-label={label} aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} className='block h-1.5 w-full overflow-hidden rounded-full bg-slate-200'><span className='block h-full rounded-full bg-emerald-600' style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></span>
}
export const Mark = ({ state, n, now }: { state: State; n: number; now?: boolean }) => <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums ${state === 'done' ? 'bg-emerald-600 text-white' : now ? 'bg-primary text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>{state === 'done' ? <Check className='h-4 w-4' aria-label='Done' /> : n}</span>

function LessonRow({ lesson: l, now }: { lesson: Lesson; now: boolean }) {
  const work = l.links.filter(isActivity).length, models = l.links.length - work, parts = [models && `${models} to explore`, work && plural(work, 'experiment')].filter(Boolean).join(', ')
  return (
    <li><button type='button' onClick={() => bio().go('levels', l.topic.slug)} className={`flex w-full items-center gap-4 rounded-xl border bg-white px-4 py-3 text-left transition hover:border-primary/60 hover:shadow-sm ${now ? 'border-primary/50 ring-2 ring-red-100' : 'border-slate-200'}`}>
      <Mark state={l.state} n={l.n} now={now} />
      <span className='min-w-0 flex-1'><span className='block text-sm font-semibold text-slate-900'>{l.topic.title}</span><span className='mt-0.5 block text-xs leading-relaxed text-slate-600'>{l.topic.description}</span>{parts && <span className='mt-1 block text-xs text-slate-500'>{parts}</span>}</span>
      {now ? <span className='inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white'>{l.state === 'started' ? 'Continue' : 'Start'}<ArrowRight className='h-3.5 w-3.5' /></span> : <ArrowRight className='h-4 w-4 shrink-0 text-slate-400' />}
    </button></li>
  )
}
export function LevelsPage() {
  const all = useTopics(), flow = useFlow(), [q, setQ] = useState(''), [chosen, setChosen] = useState(() => sessionStorage.getItem('biology-level')), t = q.trim().toLowerCase()
  const level = chosen ?? flow.next?.topic.level ?? 'beginner', list = flow.lessons.filter((l) => (t ? `${l.topic.title} ${l.topic.description}`.toLowerCase().includes(t) : l.topic.level === level))
  // In a level the student picked, the marker goes to its own first open lesson.
  const now = flow.ready ? list.find((l) => l.state !== 'done') : undefined
  return (
    <Page title='Lessons' intro='Take the lessons in order, or open any one you need. A lesson is done when you finish its experiments, or once you read it if it has none.' search={{ value: q, set: setQ, label: 'Search lessons' }}>
      {all.error ? <Problem what='The lessons' {...all} /> : !all.data ? <Loading what='lessons' /> : (
        <div className='grid items-start gap-6 lg:grid-cols-[240px_1fr]'>
          <div role='group' aria-label='Level' className='grid gap-2 sm:grid-cols-3 lg:grid-cols-1'>{LEVELS.map((l) => { const c = flow.count(l.id), on = !t && l.id === level; return (
            <button key={l.id} type='button' aria-pressed={on} onClick={() => { sessionStorage.setItem('biology-level', l.id); setChosen(l.id); setQ('') }} className={`rounded-xl border bg-white p-3.5 text-left ${on ? 'border-primary ring-1 ring-primary' : 'border-slate-200 hover:border-primary/60'}`}>
              <span className='mb-2 flex items-baseline justify-between gap-2'><span className='text-sm font-semibold text-slate-900'>{l.name}</span><span className='text-xs text-slate-600 tabular-nums'>{c.done} of {c.total}</span></span><Meter {...c} label={`${l.name} lessons done`} />
            </button>) })}</div>
          {list.length ? <ol className='space-y-2.5'>{list.map((l) => <LessonRow key={l.topic.slug} lesson={l} now={l === now && !t} />)}</ol> : <Empty>No lesson matches “{q}”.</Empty>}
        </div>)}
    </Page>
  )
}

/** The page behind every link of a lesson, with its name and picture. */
function useSteps(links: TopicLink[]): (LessonStep & { link: TopicLink; picture: ReactNode })[] {
  const o = useOrganisms(), { experiments } = useFlow(), lab = useLab(), size = `h-20 w-24 shrink-0 ${VIEW}`
  return links.map((link) => {
    const pic = (k: string) => <Thumb k={k} alt='' className={size} />
    const step = (view: View, id: string | undefined, name: string, note: string, picture: ReactNode, before?: () => void) => ({ link, view, id, name: link.label ?? name, note, picture, open: () => { before?.(); bio().go(view, id) } })
    if (link.view === 'organism') { const x = o.items?.find((y) => y.slug === link.id); return step(x && isBlood(x) ? 'blood' : 'library', link.id, x ? nameOf(x) : link.id!, '3D model', x && pic(`org:${link.id}`)) }
    if (link.view === 'organ') { const x = findOrgan(link.id!); return step('organs', link.id, x?.name ?? link.id!, 'Organ in 3D', x && pic(`organ:${link.id}`)) }
    if (isActivity(link)) { const x = experiments.find((y) => y.slug === link.id); return step(link.view === 'op' ? 'operations' : 'experiments', link.id, x?.title ?? link.id!, x ? `${link.view === 'op' ? 'Guided procedure' : 'Experiment'}, ${x.estimatedDuration} min` : 'Experiment', x && <ExperimentPicture e={x} className={size} />) }
    const [view, title] = LINK_VIEWS[link.view] ?? ['home', link.view], group = link.view === 'library' ? GROUPS.find((g) => g.id === link.id) : undefined
    const picture = lab === 'human' && link.view === 'library' ? 'org:animal-cell' : ({ library: { viruses: 'org:influenza-virus', fungi: 'org:candida-albicans', parasites: 'org:giardia-lamblia' }[link.id ?? ''] ?? 'org:escherichia-coli', infections: lab === 'human' ? 'org:sickle-cell' : 'org:influenza-virus', blood: 'org:normal-erythrocyte', microscope: 'tool:microscope', staining: 'lab:tubes', instruments: lab === 'human' ? 'tool:scalpel' : 'tool:pipette' } as Record<string, string>)[link.view] ?? 'organ:heart'
    return step(view, group?.id, group?.name ?? (lab === 'human' && view === 'infections' ? 'Blood diseases' : lab === 'human' && view === 'library' ? 'Human cells' : title), isPractice(link) ? 'Laboratory tool' : 'Library', pic(picture), () => { if (link.view === 'staining' && link.id) sessionStorage.setItem('biology-stain', link.id) })
  })
}

function Part({ n, icon: I, title, hint, last, children }: { n: number; icon: typeof BookOpen; title: string; hint: string; last?: boolean; children: ReactNode }) {
  return (
    <li className='relative flex gap-4'>
      {!last && <span aria-hidden className='absolute top-10 bottom-0 left-[17px] w-px bg-slate-200' />}
      <span className='z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-white'><I className='h-4 w-4' /></span>
      <section className={`min-w-0 flex-1 ${last ? '' : 'pb-7'}`}><h2 className='text-base font-semibold text-slate-900'>{n}. {title}</h2><p className='mb-3 text-xs text-slate-600'>{hint}</p>{children}</section>
    </li>
  )
}
export function TopicPage({ slug }: { slug: string }) {
  const q = useContent<{ topic: TopicRecord }>(`/topics/${encodeURIComponent(slug)}`), lab = useLab(), go = useBio((s) => s.go), flow = useFlow(), t = q.data?.topic, at = flow.lessons.findIndex((l) => l.topic.slug === slug), lesson = flow.lessons[at], steps = useSteps(lesson?.links ?? [])
  const mine = Boolean(t && here.topic(t, lab))
  useEffect(() => { if (mine) markOpened(slug) }, [mine, slug])
  if (q.error) return <Problem what='This lesson' {...q} />
  if (!t) return <Loading what='lesson' />
  if (!mine) return <Elsewhere what='lesson' />
  const before = flow.lessons[at - 1], after = flow.lessons[at + 1], same = flow.lessons.filter((l) => l.topic.level === t.level)
  const open = (s: LessonStep) => { bio().set({ lesson: { slug, title: t.title, steps, after: after ? { slug: after.topic.slug, title: after.topic.title } : null } }); s.open() }
  const explore = steps.filter((s) => !isPractice(s.link)), practise = steps.filter((s) => isPractice(s.link))
  const Cards = ({ list }: { list: typeof steps }) => <ul className='grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-3'>{list.map((s) => <li key={`${s.view}/${s.id ?? ''}`}><button type='button' onClick={() => open(s)} className={`${CARD} !flex-row items-center`}>{s.picture}<span className='min-w-0 flex-1 px-3 py-2'><span className='block text-sm leading-snug font-semibold text-slate-900'>{s.name}</span><span className='mt-0.5 block text-xs text-slate-600'>{s.note}</span>{isActivity(s.link) && flow.stateOf(s.link.id!) !== 'new' && <span className='mt-1 block'><StateBadge state={flow.stateOf(s.link.id!)} percent={flow.percentOf(s.link.id!)} /></span>}</span></button></li>)}</ul>
  const parts: { icon: typeof BookOpen; title: string; hint: string; body: ReactNode }[] = [
    { icon: BookOpen, title: 'Read', hint: 'The idea behind this lesson.', body: <div className='space-y-3 rounded-xl border border-slate-200 bg-white p-4'><p className='text-sm leading-relaxed text-slate-800'>{t.theory}</p>{!!t.learningObjectives?.length && <div><h3 className='mb-1.5 text-xs font-semibold text-slate-900'>After this lesson you can</h3><Bullets items={t.learningObjectives} /></div>}{t.safetyNotes && <Note tone='warn'>{t.safetyNotes}</Note>}</div> },
    ...(explore.length ? [{ icon: Box, title: 'Explore', hint: 'Turn the model, open it and select its structures.', body: <Cards list={explore} /> }] : []),
    ...(practise.length ? [{ icon: FlaskConical, title: 'Practise', hint: 'Try it yourself. Your steps are saved as you go.', body: <><Cards list={practise} />{t.linkConfig?.observation && <div className='mt-3'><Note><span className='font-semibold'>What you should see: </span>{t.linkConfig.observation}</Note></div>}</> }] : []),
  ]
  return (
    <Page title={t.title} intro={t.description} crumbs={[['Lessons', () => go('levels')]]} actions={<><Level id={t.level} /><FavouriteButton type='topic' slug={slug} /></>}>
      <div className='grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_250px] 2xl:grid-cols-[minmax(0,1fr)_320px]'>
        <div>
          <ol>{parts.map((p, i) => <Part key={p.title} n={i + 1} icon={p.icon} title={p.title} hint={p.hint} last={i === parts.length - 1}>{p.body}</Part>)}</ol>
          {!practise.length && t.linkConfig?.observation && <div className='mt-4 ml-[52px]'><Note><span className='font-semibold'>What you should see: </span>{t.linkConfig.observation}</Note></div>}
          <div className='mt-7 flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-4'>{before ? <Button tone='plain' onClick={() => go('levels', before.topic.slug)}><ArrowLeft className='h-3.5 w-3.5' />{before.topic.title}</Button> : <span />}{after && <Button tone={steps.length ? 'plain' : 'primary'} onClick={() => go('levels', after.topic.slug)}>Next lesson: {after.topic.title}<ArrowRight className='h-3.5 w-3.5' /></Button>}</div>
        </div>
        <nav aria-label='Lessons of this level' className='hidden rounded-xl border border-slate-200 bg-white p-2 lg:block'>
          <p className='px-2 pt-1 pb-2 text-xs font-semibold text-slate-900 capitalize'>{t.level} lessons</p>
          <ol>{same.map((l) => <li key={l.topic.slug}><button type='button' aria-current={l.topic.slug === slug ? 'page' : undefined} onClick={() => go('levels', l.topic.slug)} className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs ${l.topic.slug === slug ? 'bg-red-50 font-semibold text-red-950' : 'text-slate-700 hover:bg-slate-100'}`}><span className={`w-4 shrink-0 text-right tabular-nums ${l.state === 'done' ? 'text-emerald-700' : 'text-slate-500'}`}>{l.state === 'done' ? <Check className='h-4 w-4' aria-label='Done' /> : l.n}</span>{l.topic.title}</button></li>)}</ol>
        </nav>
      </div>
    </Page>
  )
}

/** Shown above an activity that was opened from a lesson: where the student is, the way back and the next activity. */
export function LessonBar({ view, id }: { view: View; id?: string }) {
  const lesson = useBio((s) => s.lesson), go = useBio((s) => s.go)
  if (!lesson || view === 'levels' || view === 'home') return null
  const at = lesson.steps.findIndex((s) => s.view === view && s.id === id), next = at >= 0 ? lesson.steps[at + 1] : undefined
  return (
    <div role='region' aria-label='Current lesson' className='flex shrink-0 items-center gap-3 border-b border-red-100 bg-red-50 px-3 py-1.5 text-xs text-slate-800'>
      <button type='button' onClick={() => go('levels', lesson.slug)} className='inline-flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1 font-semibold text-primary hover:bg-red-100'><ArrowLeft className='h-3.5 w-3.5 shrink-0' /><span className='truncate'>Lesson: {lesson.title}</span></button>
      {at >= 0 && <span className='hidden shrink-0 text-slate-600 tabular-nums sm:inline'>Activity {at + 1} of {lesson.steps.length}</span>}
      <span className='flex-1' />
      {next ? <button type='button' onClick={next.open} className='inline-flex min-w-0 items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 font-semibold text-white hover:bg-primary/90'><span className='truncate'>Next: {next.name}</span><ArrowRight className='h-3.5 w-3.5 shrink-0' /></button>
        : at >= 0 && lesson.after && <button type='button' onClick={() => go('levels', lesson.after!.slug)} className='inline-flex min-w-0 items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 font-semibold text-white hover:bg-primary/90'><span className='truncate'>Next lesson: {lesson.after.title}</span><ArrowRight className='h-3.5 w-3.5 shrink-0' /></button>}
      <button type='button' aria-label='Leave the lesson' title='Leave the lesson' onClick={() => bio().set({ lesson: null })} className='rounded-md p-1 text-slate-600 hover:bg-red-100'><X className='h-4 w-4' /></button>
    </div>
  )
}
