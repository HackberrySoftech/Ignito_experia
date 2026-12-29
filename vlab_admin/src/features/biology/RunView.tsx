/** One running activity: guided steps, controls, readings, observations, progress and saving. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, Circle, CircleDot, Heart, Pause, Play, RotateCcw, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { progressOf, stepDone } from '@biology/engines/experimentEngine.js'
import { Bullets, Button, Note, Section } from './components/ui'
import { fetchContent, forget, messageOf, send, statusOf, useContent, type ExperimentRecord, type Favourite, type ProgressRow } from './content'
import type { LabModule } from './experiments/run'
import { here, useInstruments, useLab } from './lab'
import { useFlow } from './flow'
import { useOrganisms } from './organisms/list'
import { CLINICAL, openExperiment } from './pages'
import { AboutPanel, Head, LogPanel, Text } from './panels'
import { SaveDialog } from './Saved'
import { ToolTray } from './scene/tools'
import { startRun } from './session'
import { bio, runtime, useBio } from './store'
import type { View } from './types'
import { Workspace, type Panel } from './Workspace'

/** Star that keeps an entry in the student's list. */
export function FavouriteButton({ type, slug }: { type: string; slug: string }) {
  const { data, error } = useContent<{ favourites: Favourite[] }>('/favourites'), [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(false)
  const now = on ?? Boolean(data?.favourites.some((f) => f.type === type && f.slug === slug))
  if (error) return null
  const change = async () => {
    setBusy(true)
    try { if (now) await send('DELETE', `/favourites/${type}/${slug}`); else await send('POST', '/favourites', { type, slug }); setOn(!now); forget('/favourites') } catch (e) { toast.error(messageOf(e)) } finally { setBusy(false) }
  }
  return <button type='button' disabled={busy || !data} aria-pressed={now} title={now ? 'Remove from favourites' : 'Add to favourites'} aria-label={now ? 'Remove from favourites' : 'Add to favourites'} onClick={change} className={`grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-slate-100 ${now ? 'text-rose-600' : 'text-slate-500'}`}><Heart className='h-4 w-4' fill={now ? 'currentColor' : 'none'} /></button>
}

/** After the last step: what to do next. */
function Finished({ record }: { record: ExperimentRecord }) {
  const lesson = useBio((s) => s.lesson), go = useBio((s) => s.go), flow = useFlow(), at = lesson?.steps.findIndex((s) => s.id === record.slug) ?? -1, step = at >= 0 ? lesson!.steps[at + 1] : undefined, ops = CLINICAL.includes(record.simulationType)
  const list = flow.experiments.filter((e) => CLINICAL.includes(e.simulationType) === ops), i = list.findIndex((e) => e.slug === record.slug), other = [...list.slice(i + 1), ...list.slice(0, Math.max(0, i))].find((e) => flow.stateOf(e.slug) !== 'done')
  const next = step ? { name: step.name, open: step.open } : at >= 0 && lesson!.after ? { name: lesson!.after.title, open: () => go('levels', lesson!.after!.slug) } : at < 0 && other ? { name: other.title, open: () => openExperiment(other.slug, other.simulationType) } : null
  return (
    <div role='status' className='space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5'>
      <p className='flex items-center gap-2 text-sm font-semibold text-emerald-950'><Check className='h-4 w-4' />Experiment complete</p>
      <p className='text-xs leading-relaxed text-emerald-950'>All {record.steps.length} steps are done. You can keep trying other settings, or go on.</p>
      <div className='flex flex-wrap gap-2'>{next && <Button onClick={next.open}>Next: {next.name}<ArrowRight className='h-3.5 w-3.5' /></Button>}<Button tone='plain' onClick={() => (at >= 0 ? go('levels', lesson!.slug) : go(ops ? 'operations' : 'experiments'))}>{at >= 0 ? 'Back to the lesson' : ops ? 'All operations' : 'All experiments'}</Button></div>
    </div>
  )
}
function Steps({ record }: { record: ExperimentRecord }) {
  useBio((s) => s.tick)
  const sim = runtime.sim ?? {}, ticked: number[] = sim.ticked ?? [], events = sim.events ?? {}
  const p = progressOf(record.steps, events, ticked), sent = useRef(0), [open, setOpen] = useState<number | null>(null), shown = open ?? p.current
  useEffect(() => {
    if (p.count <= sent.current) return
    const t = setTimeout(() => {
      sent.current = p.count
      send('PUT', '/progress', { experiment: record.slug, step: Math.min(record.steps.length, p.current + 1), completedSteps: p.count }).then(() => forget('/progress'), () => { sent.current = 0 })
      if (p.complete) bio().addLog('All steps of this experiment are done.', 'good')
    }, 900)
    return () => clearTimeout(t)
  }, [p.count, p.complete, p.current, record])
  const tick = (n: number) => { runtime.sim.ticked = ticked.includes(n) ? ticked.filter((x) => x !== n) : [...ticked, n]; bio().set({ tick: bio().tick + 1 }); setOpen(null) }
  return (
    <>{p.complete && <Finished record={record} />}
    <Section title='Steps' right={<span className='text-[11px] text-slate-500 tabular-nums'>{p.count} of {record.steps.length}</span>}>
      <div className='h-1 overflow-hidden rounded bg-slate-100'><div className='h-full bg-primary transition-all' style={{ width: `${p.percent}%` }} /></div>
      <ol className='space-y-1'>
        {record.steps.map((s, i) => {
          const done = p.done[i], now = i === shown, auto = Boolean(s.interactionConfig?.event)
          return (
            <li key={s.stepNumber} className={`rounded-md ${now ? 'bg-red-50/70 ring-1 ring-red-200' : ''}`}>
              <button type='button' aria-expanded={now} onClick={() => setOpen(now ? -1 : i)} className='flex w-full items-start gap-2 px-2 py-1.5 text-left text-xs'>{done ? <Check className='mt-px h-4 w-4 shrink-0 text-emerald-600' /> : i === p.current ? <CircleDot className='mt-px h-4 w-4 shrink-0 text-primary' /> : <Circle className='mt-px h-4 w-4 shrink-0 text-slate-300' />}<span className={done ? 'text-slate-500' : 'font-medium text-slate-900'}>{s.title}</span></button>
              {now && <div className='space-y-1.5 px-2 pb-2 pl-8 text-xs leading-relaxed text-slate-700'><p>{s.instruction}</p>{s.expectedObservation && <p><span className='font-semibold text-slate-900'>Expected:</span> {s.expectedObservation}</p>}{!auto && <Button tone={done ? 'plain' : 'primary'} onClick={() => tick(s.stepNumber)}>{stepDone(s, events, ticked) ? 'Undo' : 'Done'}</Button>}</div>}
            </li>
          )
        })}
      </ol>
    </Section></>
  )
}
function RecordOverview({ record: r }: { record: ExperimentRecord }) {
  const go = useBio((s) => s.go), lab = useLab(), all = useOrganisms(), tools = useInstruments()
  const instruments = r.instruments.filter((i) => tools.some((t) => t.id === i.slug)), organisms = r.organisms.flatMap((o) => all.items?.filter((x) => x.slug === o.slug && here.organism(x, lab)) ?? [])
  return (
    <>
      <Head title={r.title} sub={`${r.level[0].toUpperCase()}${r.level.slice(1)} · about ${r.estimatedDuration} minutes · ${r.categoryName}`} />
      <Text>{r.shortDescription}</Text>
      {!!r.learningObjectives?.length && <Section title='Learning objectives'><Bullets items={r.learningObjectives} /></Section>}
      {r.theory && <Section title='Theory'><Text>{r.theory}</Text></Section>}
      {r.materials.length > 0 && <Section title='Materials'><Bullets items={r.materials.map((m) => m.name)} /></Section>}
      {instruments.length > 0 && <Section title='Instruments'><div className='flex flex-wrap gap-1.5'>{instruments.map((i) => <button key={i.slug} type='button' title={i.purpose ?? undefined} onClick={() => go('instruments', i.slug)} className='rounded-full border border-slate-200 px-2.5 py-1 text-xs hover:border-primary'>{i.name}</button>)}</div></Section>}
      {r.safetyNotes && <Note tone='warn'>{r.safetyNotes}</Note>}
      {organisms.length > 0 && <Section title={lab === 'human' ? 'Related cells' : 'Related organisms'}><div className='flex flex-wrap gap-1.5'>{organisms.map((o) => <button key={o.slug} type='button' onClick={() => go(o.organismType === 'blood-cell' ? 'blood' : 'library', o.slug)} className='rounded-full border border-slate-200 px-2.5 py-1 text-xs italic hover:border-primary'>{o.scientificName}</button>)}</div></Section>}
    </>
  )
}

interface ObservationRow { id: number; observationNotes: string | null; observationData: Record<string, unknown> | null; experiment: string | null; specimen: string | null; createdAt: string }
/** Notes and current readings, stored in the student's record. */
function Observations({ id, record, module }: { id: string; record: ExperimentRecord | null; module: LabModule }) {
  const [notes, setNotes] = useState(''), [busy, setBusy] = useState(false), { data, error, notReady, retry } = useContent<{ observations: ObservationRow[] }>('/observations')
  useBio((s) => s.tick)
  const reading = module.reading?.() ?? {}, mine = (data?.observations ?? []).filter((o) => (record ? o.experiment === record.slug : !o.experiment && (o.observationData as any)?.activity === id))
  const save = async () => {
    setBusy(true)
    try {
      await send('POST', '/observations', { ...(record ? { experiment: record.slug } : {}), ...(module.specimen?.() ? { specimen: module.specimen() } : {}), notes: notes.trim(), data: { activity: id, ...reading } })
      setNotes(''); forget('/observations'); retry(); if (runtime.sim) (runtime.sim.events ??= {}).recorded = true
      bio().addLog('Observation recorded', 'good')
    } catch (e) { toast.error(statusOf(e) === 503 ? 'Observations need the biology tables on the server. They are not set up yet.' : messageOf(e)) } finally { setBusy(false) }
  }
  const remove = async (n: number) => { try { await send('DELETE', `/observations/${n}`); forget('/observations'); retry() } catch (e) { toast.error(messageOf(e)) } }
  return (
    <Section title='Record an observation'>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} rows={3} aria-label='Your observation' placeholder='What do you see? Colour, shape, size, change…' className='w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-primary focus:outline-none' />
      {Object.keys(reading).length > 0 && <p className='text-[11px] text-slate-500'>Saved with it: {Object.entries(reading).map(([k, v]) => `${k} ${v}`).join(', ')}.</p>}
      <Button disabled={busy || !notes.trim()} onClick={save}>{busy ? 'Saving…' : 'Save observation'}</Button>
      {error && <p className='text-xs text-amber-800'>{notReady ? 'The server has no biology tables yet, so observations cannot be stored.' : error}</p>}
      {mine.length > 0 && <ul className='space-y-1.5'>{mine.slice(0, 20).map((o) => <li key={o.id} className='flex gap-2 rounded-md border border-slate-200 p-2 text-xs'><div className='min-w-0 flex-1'><p className='whitespace-pre-wrap text-slate-800'>{o.observationNotes}</p><p className='mt-0.5 text-[11px] text-slate-500'>{new Date(o.createdAt).toLocaleString()}{Object.entries(o.observationData ?? {}).filter(([k]) => k !== 'activity').map(([k, v]) => ` · ${k} ${v}`).join('')}</p></div><button type='button' title='Delete observation' aria-label='Delete observation' onClick={() => remove(o.id)} className='h-6 w-6 shrink-0 rounded text-slate-400 hover:text-rose-700'><Trash2 className='mx-auto h-3.5 w-3.5' /></button></li>)}</ul>}
    </Section>
  )
}

/** An unfinished experiment opens at the step the student had reached. A finished one, or one that is reset, starts again. */
async function resumeSteps(record: ExperimentRecord) {
  const sim = runtime.sim
  const row = await fetchContent<{ progress: ProgressRow[] }>('/progress').then((r) => r.progress.find((p) => p.experiment === record.slug), () => undefined)
  if (!row || row.status === 'completed' || runtime.sim !== sim || sim.ticked?.length || Object.keys(sim.events ?? {}).length) return
  const n = Math.min(record.steps.length - 1, Math.round((row.percent / 100) * record.steps.length))
  if (n < 1) return
  for (const s of record.steps.slice(0, n)) { const e = s.interactionConfig?.event; if (e) (sim.events ??= {})[e] = true; else sim.ticked = [...(sim.ticked ?? []), s.stepNumber] }
  bio().set({ tick: bio().tick + 1 })
  bio().addLog(`Continuing at step ${n + 1}. The experiment itself starts fresh.`)
}
export function RunView({ id, module, title, record = null, back }: { id: string; module: LabModule; title: string; record?: ExperimentRecord | null; back?: { view: View; name: string } }) {
  const ready = useBio((s) => s.run?.id === id), playing = useBio((s) => s.playing), speed = useBio((s) => s.speed), set = useBio((s) => s.set), go = useBio((s) => s.go), [saving, setSaving] = useState(false), [begun, setBegun] = useState(false), [round, setRound] = useState(0)
  useEffect(() => { startRun(id, module, title); setBegun(true); if (record) void resumeSteps(record) }, [id, module])
  const operation = Boolean(module.guided), { Scene, View: Page, Controls, Observe, Monitor } = module
  const stage = useMemo(() => ({ id: `run-${id}`, ...module.camera }), [id, module])
  if (!ready || !begun) return <div className='h-full bg-slate-50' />
  const work: Panel = operation ? { id: 'procedure', name: 'Procedure', body: <Controls /> } : { id: 'experiment', name: record ? 'Experiment' : 'Controls', body: <>{record && <Steps record={record} />}<Controls /><Observe /></> }
  return (
    <div className='relative h-full'>
      <Workspace title={title} crumb={back?.name ?? 'Laboratory'} onBack={back && (() => go(back.view))} stage={stage} scene={Scene && <Scene key={round} />} view={Page && <Page key={round} />} corner={Monitor && <Monitor />}
        actions={record && <FavouriteButton type='experiment' slug={record.slug} />}
        panels={[...(record || module.about ? [{ id: 'overview' as const, name: 'Overview', body: record ? <RecordOverview record={record} /> : <AboutPanel id={id} module={module} /> }] : []), work, { id: 'observations', name: 'Observations', body: <>{!operation && <Observe />}<Observations id={id} record={record} module={module} /><LogPanel /></> }]}
        bottom={<>
          {module.tools && <ToolTray tools={module.tools} hint={module.toolHint} />}
          <div className='pointer-events-auto flex items-center gap-1 rounded-lg border border-slate-200 bg-white/92 p-1 text-xs font-medium text-slate-700 shadow-sm'>
            {!module.still && <>
            <button type='button' onClick={() => set({ playing: !playing })} className='flex items-center gap-1.5 rounded-md px-2.5 py-1.5 hover:bg-slate-100'>{playing ? <Pause className='h-3.5 w-3.5' /> : <Play className='h-3.5 w-3.5' />}{playing ? 'Pause' : 'Play'}</button>
            {[0.5, 1, 2].map((v) => <button key={v} type='button' aria-pressed={speed === v} aria-label={`Speed ${v}×`} onClick={() => set({ speed: v })} className={`hidden rounded-md px-2 py-1.5 tabular-nums sm:block ${speed === v ? 'bg-primary text-white' : 'hover:bg-slate-100'}`}>{v}×</button>)}
            <span className='mx-1 h-5 w-px bg-slate-200' />
            </>}
            <button type='button' onClick={() => { startRun(id, module, title); setRound((r) => r + 1); bio().look({ preset: 'reset' }) }} className='flex items-center gap-1.5 rounded-md px-2.5 py-1.5 hover:bg-slate-100'><RotateCcw className='h-3.5 w-3.5' />Reset</button>
            <button type='button' onClick={() => setSaving(true)} className='flex items-center gap-1.5 rounded-md px-2.5 py-1.5 hover:bg-slate-100'><Save className='h-3.5 w-3.5' />Save</button>
          </div></>} />
      {saving && <SaveDialog title={title} onClose={() => setSaving(false)} />}
    </div>
  )
}
