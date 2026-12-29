/** The virtual microscope as an experiment module: slide box, 3D microscope, eyepiece, controls and captured fields. */
import { useMemo, useState } from 'react'
import { Camera, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Droplet, Tags } from 'lucide-react'
import { microscopeSlides } from '@biology/data/labs.js'
import * as scope from '@biology/engines/microscopeEngine.js'
import { Button, Choice, Note, Section, Slider, Stat } from '../components/ui'
import { Problem, type SpecimenCard } from '../content'
import { mark, useLive, type LabModule } from '../experiments/run'
import { Stage } from '../scene/Stage'
import { here, useLab } from '../lab'
import { bio, runtime } from '../store'
import { Eyepiece, FieldPicture, pictureField, useSlides } from './Eyepiece'
import { PARTS, Scope3D } from './Scope3D'

export interface ScopeConfig { specimens?: string[]; compare?: string; parts?: boolean }
const TYPES: Record<string, string> = { bacteria: 'Bacteria', blood: 'Blood smears', platelets: 'Platelets', fungus: 'Fungi', parasite: 'Parasites', plant: 'Plant cells', animal: 'Animal cells', tissue: 'Human tissue', 'microbial-structures': 'Microbial structures' }
const poke = () => bio().set({ tick: bio().tick + 1 })
type Sim = ReturnType<typeof scope.create> & { captures: any[]; seen?: string[] }

function check(sim: Sim, p: any) {
  const v = scope.view(sim, p)
  if (sim.slide && v.sharp) mark(`sharp-${p.objective}`)
  return v
}
function choose(sim: Sim, s: SpecimenCard) {
  scope.placeSlide(sim, s.slug); mark('slide')
  sim.seen = [...new Set([...(sim.seen ?? []), s.slug])]
  bio().addLog(`Slide on the stage: ${s.name}. Bring it into focus.`); poke()
}
function setObjective(power: number) {
  const s = bio(), sim = runtime.sim as Sim
  if (s.run!.params.objective === power) return
  // Lenses are parfocal: the image stays close to focus, but needs the fine knob.
  if (sim.slide) sim.z += sim.z >= 0 ? 2.5 : -2.5
  s.setParam({ objective: power }); s.addLog(`Objective ${scope.objective(power).name}: total magnification ${power * s.run!.params.eyepiece}×`)
}

export function microscopeModule(config: ScopeConfig = {}): LabModule {
  const defaults = { ...scope.defaults, zoom: 2.5, compare: null as string | null, labels: Boolean(config.parts) }
  const useBox = () => { const all = useSlides(), lab = useLab(), chosen = useMemo(() => (config.specimens ? (microscopeSlides(config.specimens, lab) as string[]) : null), [lab]), slides = useMemo(() => all.slides?.filter((s) => here.specimen(s, lab) || chosen?.includes(s.slug)) ?? null, [all.slides, lab, chosen]), list = useMemo(() => (slides && chosen ? chosen.map((s) => slides.find((x) => x.slug === s)).filter((x): x is SpecimenCard => Boolean(x)) : slides), [slides, chosen]); return { ...all, slides, list } }

  function View() {
    const { p, set, sim } = useLive<Sim>(), q = useBox(), [part, setPart] = useState<string | null>(null)
    if (q.error) return <Problem what='The slides' {...q} />
    const slide = q.slides?.find((s) => s.slug === sim.slide), v = check(sim, p), um = v.fieldUm / p.zoom, optics = { blur: v.blur, brightness: v.brightness, contrast: v.contrast }
    const move = (dx: number, dy: number) => { scope.moveBy(sim, dx, dy); mark('moved'); poke() }
    const focus = (d: number) => { scope.focusBy(sim, d * (p.objective >= 40 ? 0.4 : 2)); poke() }
    const other = q.slides?.find((s) => s.slug === p.compare)
    return (
      <div className='flex h-full flex-col lg:flex-row'>
        <div className='relative h-[36%] min-w-0 lg:h-full lg:w-[42%]'>
          <Stage id='scope' home={[2.1, 0.55, 3.9]} target={[0, 0.02, 0]} min={1.4} max={7}><Scope3D state={{ ...sim, ...(p as any) }} labels={p.labels} selected={part} onPick={(id) => setPart(id === part ? null : id)} onObjective={setObjective} /></Stage>
          <div className='absolute top-3 left-3 max-w-60 space-y-2'>
            <button type='button' aria-pressed={p.labels} onClick={() => set({ labels: !p.labels })} className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium shadow-sm ${p.labels ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-700'}`}><Tags className='h-3.5 w-3.5' />Part names {p.labels ? 'on' : 'off'}</button>
            {part && <div role='status' className='rounded-lg border border-slate-200 bg-white/95 p-2.5 text-xs shadow-sm'><p className='font-semibold text-slate-900'>{PARTS[part].name}</p><p className='mt-0.5 text-slate-600'>{PARTS[part].text}</p></div>}
          </div>
        </div>
        <div className='relative grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] gap-2 border-t border-slate-200 bg-white/60 p-4 pb-16 lg:border-t-0 lg:border-l'>
          <div className='flex min-h-0 items-center justify-center gap-6 [container-type:size]'>
            <div style={{ width: other ? 'min(46cqw, 92cqh)' : 'min(92cqw, 92cqh)' }}>
              <Eyepiece config={slide?.specimenConfig ?? null} models={q.models} x={sim.x} y={sim.y} um={um} optics={optics} onMove={slide && move} onFocus={slide && focus} names={p.marks} onName={(h) => bio().addLog(`Identified: ${h.name}. ${h.text}`)} label={slide ? `${slide.name} at ${v.total} times, ${v.focus.toLowerCase()}` : 'Empty field of view'} />
              {other && <p className='mt-5 text-center text-xs font-semibold text-slate-800'>{slide?.name ?? 'No slide'}</p>}
            </div>
            {other && <div style={{ width: 'min(46cqw, 92cqh)' }}><Eyepiece config={other.specimenConfig} models={q.models} x={sim.x} y={sim.y} um={um} names={p.marks} label={`${other.name} for comparison`} /><p className='mt-5 text-center text-xs font-semibold text-slate-800'>{other.name}</p></div>}
          </div>
          <div className='flex flex-wrap items-center justify-center gap-2 pt-3 text-xs'>
            <span className='font-semibold text-slate-900 tabular-nums'>{v.total}×</span>
            <span className='text-slate-600 tabular-nums'>Field {um >= 1000 ? `${(um / 1000).toFixed(1)} mm` : `${Math.round(um)} µm`}</span>
            {slide && <span className={`rounded-full px-2.5 py-1 font-semibold ${v.sharp ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{v.focus}</span>}
            {!slide && <span className='text-slate-600'>Choose a slide in the panel to begin.</span>}
            <span role='group' aria-label='Objective' className='flex gap-1'>{scope.OBJECTIVES.map((o) => <button key={o.power} type='button' aria-pressed={p.objective === o.power} onClick={() => setObjective(o.power)} className={`rounded-md border px-2.5 py-1.5 font-semibold ${p.objective === o.power ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-primary/60'}`}>{o.power}×{o.oil ? ' oil' : ''}</button>)}</span>
          </div>
        </div>
      </div>
    )
  }
  function Controls() {
    const { p, set, sim } = useLive<Sim>(), q = useBox(), [all, setAll] = useState(false)
    if (!sim?.captures) return null
    const v = scope.view(sim, p), list = q.list ?? [], groups = [...new Set(list.map((s) => s.specimenType))], step = p.objective >= 40 ? 0.4 : 2
    const nudge = (d: number) => { scope.focusBy(sim, d); poke() }, go = (x: number, y: number) => { const um = v.fieldUm / p.zoom; scope.moveBy(sim, x * um * 0.3, y * um * 0.3); mark('moved'); poke() }
    const slide = list.find((s) => s.slug === sim.slide)
    return (
      <>
        <Section title='Slide box' right={list.length > 6 ? <button type='button' className='text-xs font-semibold text-primary' onClick={() => setAll(!all)}>{all ? 'Fewer' : `All ${list.length}`}</button> : undefined}>
          <div className={`space-y-2 overflow-y-auto ${all ? 'max-h-[26rem]' : 'max-h-56'}`}>{groups.map((g) => <div key={g}>{groups.length > 1 && <p className='mb-1 text-[11px] text-slate-500'>{TYPES[g] ?? g}</p>}<div className='grid grid-cols-2 gap-1.5'>{list.filter((s) => s.specimenType === g).map((s) => <button key={s.slug} type='button' aria-pressed={sim.slide === s.slug} title={s.description} onClick={() => choose(sim, s)} className={`flex items-center gap-2 rounded-md border p-1.5 text-left text-[11px] leading-tight font-medium ${sim.slide === s.slug ? 'border-primary bg-red-50 text-red-950' : 'border-slate-200 text-slate-700 hover:border-primary/60'}`}><FieldPicture config={s.specimenConfig} models={q.models} um={pictureField(s.specimenConfig)} className='h-9 w-9 shrink-0 rounded-full' /><span className='line-clamp-3'>{s.name}</span></button>)}</div></div>)}</div>
          {slide && <p className='text-xs text-slate-600'>{slide.description} Synthetic specimen.</p>}
        </Section>
        <Section title='Focus'>
          <div className='flex items-center gap-1.5'><Button tone='plain' disabled={!sim.slide} title='Coarse focus up' onClick={() => nudge(12)}>Coarse +</Button><Button tone='plain' disabled={!sim.slide} title='Coarse focus down' onClick={() => nudge(-12)}>Coarse −</Button><Button tone='plain' disabled={!sim.slide} title='Fine focus up' onClick={() => nudge(step)}>Fine +</Button><Button tone='plain' disabled={!sim.slide} title='Fine focus down' onClick={() => nudge(-step)}>Fine −</Button></div>
          <Slider label='Stage height' value={+sim.z.toFixed(1)} min={-scope.RANGE} max={scope.RANGE} step={0.1} onChange={(z) => { sim.z = z; poke() }} format={(z) => `${z > 0 ? '+' : ''}${z.toFixed(1)} µm`} />
          {p.objective === 100 && <Button tone={sim.oil ? 'plain' : 'primary'} disabled={!sim.slide} onClick={() => { sim.oil = !sim.oil; bio().addLog(sim.oil ? 'Immersion oil added. Light no longer bends away between slide and lens.' : 'Oil wiped off'); poke() }}><Droplet className='h-3.5 w-3.5' />{sim.oil ? 'Wipe off oil' : 'Add immersion oil'}</Button>}
        </Section>
        <Section title='Light'>
          <Slider label='Lamp' value={p.lamp} min={0} max={1} step={0.01} onChange={(lamp) => set({ lamp })} format={(x) => `${Math.round(x * 100)} %`} /><Slider label='Iris opening' value={p.iris} min={0.05} max={1} step={0.01} onChange={(iris) => set({ iris })} format={(x) => `${Math.round(x * 100)} %`} /><Slider label='Contrast' value={p.contrast} min={0.5} max={1.8} step={0.01} onChange={(contrast) => set({ contrast })} format={(x) => `${Math.round(x * 100)} %`} />
          {v.light !== 'Good' && sim.slide && <Note tone='warn'>{v.light}. {v.light === 'Too dark' ? 'Raise the lamp or open the iris.' : 'Lower the lamp or close the iris a little.'}</Note>}
        </Section>
        <Section title='Slide position'>
          <div className='flex items-center gap-4'><div className='grid grid-cols-3 gap-1'>{([[null], ['Up', 0, -1, ChevronUp], [null], ['Left', -1, 0, ChevronLeft], [null], ['Right', 1, 0, ChevronRight], [null], ['Down', 0, 1, ChevronDown], [null]] as any[]).map(([n, x, y, I], i) => (n ? <button key={i} type='button' disabled={!sim.slide} aria-label={`Move slide ${n.toLowerCase()}`} title={n} onClick={() => go(x, y)} className='grid h-7 w-7 place-items-center rounded border border-slate-200 hover:border-primary/60 disabled:opacity-40'><I className='h-4 w-4' /></button> : <span key={i} />))}</div><div className='flex-1'><Slider label='Camera zoom' value={p.zoom} min={1} max={8} step={0.1} onChange={(zoom) => set({ zoom })} format={(x) => `${x.toFixed(1)}×`} /></div></div>
        </Section>
        <Choice label='Names in the field' value={p.marks ? 'on' : 'off'} options={[{ id: 'on', name: 'Show on click' }, { id: 'off', name: 'Hidden' }]} onChange={(x) => set({ marks: x === 'on' })} />
        {q.slides && <label className='block text-xs text-slate-600'>Compare with<select value={p.compare ?? ''} onChange={(e) => { set({ compare: e.target.value || null }); if (e.target.value && sim.slide) mark('compared') }} className='mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900'><option value=''>No second slide</option>{q.slides.filter((s) => s.slug !== sim.slide && (list.length < 3 || list.includes(s) || s.slug === config.compare || s.specimenType === slide?.specimenType)).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label>}
      </>
    )
  }
  function Observe() {
    const { p, sim } = useLive<Sim>(), q = useBox()
    if (!sim?.captures) return null
    const v = scope.view(sim, p)
    return (
      <>
        <div className='grid grid-cols-2 gap-2'><Stat label='Magnification' value={v.total} unit='×' /><Stat label='Smallest visible detail' value={scope.resolution(p).toFixed(2)} unit='µm' /></div>
        <Section title='Captured fields' right={<Button disabled={!sim.slide} onClick={() => { const shot: any = scope.capture(sim, p); shot.um = v.fieldUm / p.zoom; mark('captured'); bio().addLog(`Field captured at ${shot.magnification}×, ${shot.focus.toLowerCase()}`, 'good'); poke() }}><Camera className='h-3.5 w-3.5' />Capture</Button>}>
          {sim.captures.length ? <ul className='grid grid-cols-3 gap-2'>{sim.captures.map((s: any, i: number) => { const slide = q.slides?.find((x) => x.slug === s.slide); return slide && <li key={i}><button type='button' title='Go back to this field' onClick={() => { sim.slide = s.slide; sim.x = s.x; sim.y = s.y; sim.z = 0; bio().setParam({ objective: s.magnification / p.eyepiece, zoom: s.fieldUm / s.um }) }} className='block w-full text-left'><FieldPicture config={slide.specimenConfig} models={q.models} x={s.x} y={s.y} um={s.um} className='aspect-square w-full rounded-md' /><span className='mt-0.5 block text-[10px] leading-tight text-slate-600'>{s.magnification}× {slide.name}</span></button></li> })}</ul> : <p className='text-xs text-slate-500'>Capture a field to keep it with this session.</p>}
        </Section>
      </>
    )
  }
  return {
    engine: { defaults, create: scope.create, step: scope.step }, still: true, View, Controls, Observe,
    specimen: () => runtime.sim?.slide ?? null,
    reading: () => { const p = bio().run?.params, sim = runtime.sim; return p && sim?.slide ? { magnification: `${scope.totalMagnification(p as any)}×`, focus: scope.view(sim, p as any).focus } : ({} as Record<string, string>) },
    about: { aim: 'Bring a slide into focus and describe what you see at each magnification.', steps: ['Put a slide on the stage.', 'Focus at 4× or 10× with the coarse knob.', 'Change to 40× and use only the fine knob.', 'At 100×, add immersion oil.', 'Move the slide, click objects to name them and capture fields.'], theory: ['Total magnification is eyepiece times objective.', 'The field of view gets smaller as magnification rises.', 'A closed iris gives contrast. An open iris gives detail.', 'Oil keeps light from bending away between glass and lens.'] },
  }
}
