/** Guided comparison of a few 3D models. */
import { useEffect } from 'react'
import { Loading, Problem, useContent, type ListOf, type OrganismCard, type OrganismRecord } from '../content'
import { Choice, Section } from '../components/ui'
import { ModelButtons, ModelNote, nameOf, OrganismScene, setMode, StructureList, Turned } from '../organisms/Viewer'
import { openSlide } from '../organisms/OrganismPage'
import { Text } from '../panels'
import { Stage } from '../scene/Stage'
import { ViewerBar } from '../components/ViewerBar'
import { bio, runtime, useBio } from '../store'
import { mark, useLive, type LabModule } from './run'

export function exploreModule({ organisms, slide }: { organisms: string[]; slide?: string }): LabModule {
  const useOne = (slug: string | null) => useContent<{ organism: OrganismRecord }>(slug ? `/organisms/${slug}` : null)
  function View() {
    const { p } = useLive(), a = useOne(p.organism), b = useOne(p.other), { structure, mode, spin } = useBio()
    useEffect(() => { if (structure) { const s = runtime.sim, seen: string[] = s.seen ?? []; if (!seen.includes(`${p.organism}/${structure}`)) s.seen = [...seen, `${p.organism}/${structure}`]; if (s.seen.length >= 3) mark('structures3') } }, [structure])
    useEffect(() => { if (mode === 'section') mark('section') }, [mode])
    useEffect(() => { if (spin) { const t = setTimeout(() => mark('rotated'), 1500); return () => clearTimeout(t) } }, [spin])
    useEffect(() => { if (b.data) mark('compared') }, [b.data])
    if (a.error) return <Problem what='The models' {...a} />
    if (!a.data) return <Loading what='model' />
    return <><Stage id={`explore-${p.organism}-${b.data ? p.other : ''}`} home={b.data ? [0, 0.5, 6.8] : [0, 0.45, 5.3]} min={0.8}><Turned onTurn={() => mark('rotated')} /><OrganismScene organism={a.data.organism} structures={a.data.organism.structures} other={b.data?.organism} otherStructures={b.data?.organism.structures} /></Stage><div className='pointer-events-none absolute top-3 right-3'><ViewerBar cut fullscreen={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.() }} /></div><div className='pointer-events-none absolute inset-x-3 bottom-16 flex justify-center'><ModelButtons /></div></>
  }
  function Controls() {
    const { p, set } = useLive(), all = useContent<ListOf<OrganismCard>>('/organisms?limit=200'), a = useOne(p.organism).data?.organism, card = (s: string) => all.data?.items.find((o) => o.slug === s)
    const options = organisms.map((s) => ({ id: s, name: card(s) ? nameOf(card(s)!) : s }))
    return (
      <>
        <Choice label='Model' value={p.organism} options={options} onChange={(organism) => { set({ organism, other: p.other === organism ? null : p.other }); bio().set({ structure: null }); setMode('normal') }} />
        <Choice label='Beside it' value={p.other ?? 'none'} options={[{ id: 'none', name: 'Nothing' }, ...options.filter((o) => o.id !== p.organism)]} onChange={(o) => { set({ other: o === 'none' ? null : o }); bio().set({ structure: null }) }} />
        {a && <Section title={nameOf(a)}><Text>{a.description}</Text>{a.sizeDescription && <p className='text-xs text-slate-600'>Size: {a.sizeDescription}</p>}<ModelNote organism={a} /></Section>}
        {a && <StructureList structures={a.structures} />}
        {slide && <button type='button' onClick={() => openSlide(slide)} className='text-xs font-semibold text-primary underline'>See these shapes under the microscope</button>}
      </>
    )
  }
  return { engine: { defaults: { organism: organisms[0], other: null }, create: () => ({ events: {}, seen: [] }), step: () => undefined }, still: true, View, Controls, Observe: () => null, reading: () => ({ model: bio().run?.params.organism ?? '' }) }
}
