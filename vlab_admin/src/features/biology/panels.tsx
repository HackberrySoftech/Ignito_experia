/** Right-hand panel contents: body, organ, disease, module overview and activity log. */
import { useEffect, useRef } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { findModule } from '@biology/data/modules.js'
import { Bullets, Button, Choice, Note, Section, Slider } from './components/ui'
import { diseasesOf, findDisease } from './diseases/catalogue'
import type { LabModule } from './experiments/run'
import { LAYERS, REGIONS } from './organs/body'
import { findOrgan, MODELS, SOURCE_LABEL, SYSTEMS, systemOf } from './organs/catalogue'
import { partLabel } from './scene/assets'
import { bio, useBio } from './store'
import type { Organ } from './types'

export const Head = ({ title, sub }: { title: string; sub?: string }) => <div><h2 className='text-base font-semibold text-slate-900'>{title}</h2>{sub && <p className='mt-0.5 text-xs text-slate-500'>{sub}</p>}</div>
export const Text = ({ children }: { children: React.ReactNode }) => <p className='text-sm leading-relaxed text-slate-700'>{children}</p>
const toggle = (id: string) => bio().set({ hidden: bio().hidden.includes(id) ? bio().hidden.filter((h) => h !== id) : [...bio().hidden, id] })
function LayerRow({ id, name, color, active, onPick }: { id: string; name: string; color?: string; active?: boolean; onPick?: () => void }) {
  const off = useBio((s) => s.hidden.includes(id))
  return (
    <li className={`flex items-center gap-2 rounded-md px-1.5 py-0.5 ${active ? 'bg-red-50' : ''}`}>
      {color && <span className='h-2.5 w-2.5 rounded-full' style={{ background: color }} />}
      {onPick ? <button type='button' onClick={onPick} className={`flex-1 py-1 text-left text-xs hover:text-primary ${off ? 'text-slate-400' : 'text-slate-800'}`}>{name}</button> : <span className={`flex-1 py-1 text-xs ${off ? 'text-slate-400' : 'text-slate-800'}`}>{name}</span>}
      <button type='button' aria-pressed={!off} aria-label={`${off ? 'Show' : 'Hide'} ${name}`} title={off ? 'Show' : 'Hide'} onClick={() => toggle(id)} className='rounded p-1 text-slate-500 hover:bg-slate-100'>{off ? <EyeOff className='h-3.5 w-3.5' /> : <Eye className='h-3.5 w-3.5' />}</button>
    </li>
  )
}

export function BodyPanel({ sex, setSex }: { sex: 'male' | 'female'; setSex: (s: 'male' | 'female') => void }) {
  const { structure, set, go, hidden, xray } = useBio()
  const region = REGIONS.find((r) => r.id === structure), organ = structure === 'skin' ? findOrgan('skin') : region && findOrgan(region.organ)
  const solo = region && REGIONS.every((r) => r.id === region.id || hidden.includes(r.id))
  return (
    <>
      <Head title='Human Body Explorer' sub='Select an organ on the model or in the list.' />
      <div className='grid grid-cols-2 gap-2'><Choice label='Body' value={sex} options={[{ id: 'male', name: 'Male' }, { id: 'female', name: 'Female' }]} onChange={setSex} /><Choice label='Skin' value={hidden.includes('skin') ? 'off' : xray ? 'clear' : 'solid'} options={[{ id: 'solid', name: 'Solid' }, { id: 'clear', name: 'Clear' }]} onChange={(v) => set({ xray: v === 'clear', hidden: hidden.filter((h) => h !== 'skin') })} /></div>
      {organ && (
        <div className='space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3'>
          <p className='text-sm font-semibold text-slate-900'>{region?.name ?? organ.name}</p><Text>{organ.summary} {organ.fn}</Text>
          <div className='flex gap-2'><Button onClick={() => go('organs', organ.id)}>Explore inside<ArrowRight className='h-3.5 w-3.5' /></Button>{region && <Button tone='plain' onClick={() => set({ hidden: solo ? [] : ['skin', 'skeleton', ...REGIONS.filter((r) => r.id !== region.id).map((r) => r.id)] })}>{solo ? 'Show all' : 'Show only this'}</Button>}</div>
        </div>
      )}
      <Section title='Layers' right={hidden.length ? <button type='button' className='text-xs font-semibold text-primary' onClick={() => set({ hidden: [] })}>Show all</button> : undefined}><ul>{LAYERS.map((l) => <LayerRow key={l.id} id={l.id} name={l.name} />)}</ul></Section>
      {SYSTEMS.map((s) => { const list = REGIONS.filter((r) => r.system === s.id); return list.length > 0 && <Section key={s.id} title={s.name}><ul>{list.map((r) => <LayerRow key={r.id} id={r.id} name={r.name} color={r.color} active={r.id === structure} onPick={() => set({ structure: r.id, hidden: hidden.filter((h) => h !== r.id), ...(hidden.includes('skin') ? {} : { xray: true }) })} />)}</ul></Section> })}
    </>
  )
}

const CREDIT = <details className='text-xs text-slate-500'><summary className='cursor-pointer'>Model credits</summary><p className='mt-1 leading-relaxed'>Liver, gallbladder, rectum, stomach and appendix: BodyParts3D, © The Database Center for Life Science, CC BY 4.0, modified. Salivary glands, pharynx and body models: derived from Z-Anatomy, CC BY-SA 4.0. Full record: <a className='underline' href={`${import.meta.env.BASE_URL}glb_biology/MODEL_SOURCES.md`} target='_blank' rel='noreferrer'>model sources</a>.</p></details>

export function OrganPanel({ organ }: { organ: Organ }) {
  const { structure, set, look, go } = useBio(), src = organ.source, model = src.type === 'glb' ? MODELS.find((m) => m.file === src.file) : undefined
  const parts = model && !(src.type === 'glb' && src.only) && model.meshes.length > 1 ? [...model.meshes] : [], related = diseasesOf(organ.id), chosen = organ.structures.find((s) => s.name === structure)
  return (
    <>
      <Head title={organ.name} sub={`${systemOf(organ.system).name} · ${SOURCE_LABEL[src.type]}`} />
      <Text>{organ.summary}</Text>
      <Section title='Function'><Text>{organ.fn}</Text></Section>
      {(organ.note || src.type === 'missing') && <Note tone='warn'>{organ.note ?? 'No 3D model was supplied for this organ, so only its place in the body is shown.'}</Note>}
      {organ.structures.length > 0 && src.type !== 'missing' && (
        <Section title='Structures'>
          <ul className='space-y-1'>{organ.structures.map((s) => <li key={s.name}><button type='button' aria-pressed={s.name === structure} onClick={() => { set({ structure: s.name }); if (s.at) look({ focus: s.at }) }} className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs transition ${s.name === structure ? 'border-primary bg-red-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}><span className='font-semibold text-slate-900'>{s.name}</span>{s.name === chosen?.name && <span className='mt-0.5 block text-slate-700'>{s.text}</span>}</button></li>)}</ul>
        </Section>
      )}
      {parts.length > 0 && <Section title='Show and hide parts'><ul>{parts.map((p) => <LayerRow key={p} id={p} name={partLabel(p)} active={structure === partLabel(p)} />)}</ul></Section>}
      <Section title='Facts'><Bullets items={organ.facts} /></Section>
      {related.length > 0 && <Section title='Diseases of this organ'><div className='flex flex-wrap gap-1.5'>{related.map((d) => <button key={d.id} type='button' onClick={() => go('diseases', organ.id, d.id)} className='rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary'>{d.name}</button>)}</div></Section>}
      {CREDIT}
    </>
  )
}

export function DiseasePanel({ id }: { id: string }) {
  const { severity, compare, set, go, look, addLog } = useBio(), d = findDisease(id)!, others = diseasesOf(d.organ).filter((x) => x.id !== id)
  const signs = d.signs.map(([label, a, b, unit, dec = 0]) => ({ label, a: a.toFixed(dec), v: (a + (b - a) * severity).toFixed(dec), unit }))
  return (
    <>
      <Head title={d.name} sub={findOrgan(d.organ)?.name} />
      <Text>{d.summary}</Text>
      <Choice label='Show' columns={3} value={compare} options={[{ id: 'both', name: 'Side by side' }, { id: 'normal', name: 'Healthy' }, { id: 'affected', name: 'Affected' }]} onChange={(v) => { set({ compare: v }) }} />
      <Slider label='Severity' value={severity} min={0} max={1} step={0.02} onChange={(v) => set({ severity: v })} format={(v) => `${v < 0.1 ? 'None' : v < 0.4 ? 'Mild' : v < 0.7 ? 'Moderate' : 'Severe'}, ${Math.round(v * 100)} %`} />
      <Button tone='plain' onClick={() => { set({ compare: 'affected' }); setTimeout(() => look({ focus: d.focus }), 60); addLog(`Inspected affected area: ${d.affected[0]}`) }}>Zoom to the affected area</Button>
      <Section title='What changes'><Text>{d.visible}</Text></Section>
      {signs.length > 0 && <Section title='Effect on readings'><table className='w-full text-xs'><thead className='text-left text-slate-500'><tr><th className='py-1 font-medium'>Reading</th><th className='text-right font-medium'>Healthy</th><th className='text-right font-medium'>At this severity</th></tr></thead><tbody>{signs.map((s) => <tr key={s.label} className='border-t border-slate-100'><td className='py-1.5 pr-2'>{s.label}</td><td className='text-right text-slate-500 tabular-nums'>{s.a} {s.unit}</td><td className='text-right font-semibold text-rose-700 tabular-nums'>{s.v} {s.unit}</td></tr>)}</tbody></table><p className='text-[11px] text-slate-500'>Typical values for teaching.</p></Section>}
      <Section title='Affected structures'><Bullets items={d.affected} /></Section>
      <Section title='Causes'><Bullets items={d.causes} /></Section>
      <Section title='Symptoms'><Bullets items={d.symptoms} /></Section>
      {others.length > 0 && <Section title='Other diseases of this organ'><div className='flex flex-wrap gap-1.5'>{others.map((x) => <button key={x.id} type='button' onClick={() => go('diseases', d.organ, x.id)} className='rounded-full border border-slate-200 px-2.5 py-1 text-xs hover:border-primary'>{x.name}</button>)}</div></Section>}
    </>
  )
}

export function AboutPanel({ id, module }: { id: string; module: LabModule }) {
  const m = findModule(id)!, a = module.about!
  return <><Head title={m.title} sub={`About ${m.minutes} minutes`} /><Section title='Aim'><Text>{a.aim}</Text></Section><Section title='What to do'><ol className='list-decimal space-y-1 pl-4 text-xs leading-relaxed text-slate-700'>{a.steps.map((s) => <li key={s}>{s}</li>)}</ol></Section><Section title='Key ideas'><Bullets items={a.theory} /></Section></>
}

export function LogPanel() {
  const log = useBio((s) => s.log), end = useRef<HTMLLIElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [log.length])
  return (
    <Section title='Activity log' right={log.length ? <button type='button' className='text-xs font-semibold text-primary' onClick={() => bio().set({ log: [] })}>Clear</button> : undefined}>
      {log.length ? <ol aria-live='polite' className='max-h-72 space-y-1.5 overflow-y-auto'>{log.map((l, i) => <li key={i} ref={i === log.length - 1 ? end : undefined} className='flex gap-2 text-xs leading-relaxed'><span className='shrink-0 text-slate-400 tabular-nums'>{Math.floor(l.t / 60)}:{String(l.t % 60).padStart(2, '0')}</span><span className={l.kind === 'warn' ? 'text-amber-800' : l.kind === 'good' ? 'text-emerald-800' : 'text-slate-700'}>{l.text}</span></li>)}</ol> : <p className='text-xs text-slate-500'>What you do and see is recorded here.</p>}
    </Section>
  )
}
