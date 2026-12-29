/** One microorganism, cell or blood component: 3D model, facts, structures, diseases, slides and comparison. */
import { useEffect, useState } from 'react'
import { ArrowRight, Microscope } from 'lucide-react'
import { Bullets, Button, Section } from '../components/ui'
import { FavouriteButton } from '../RunView'
import { Loading, Problem, useContent, type ListOf, type OrganismCard, type OrganismRecord } from '../content'
import { FieldPicture, pictureField, useSlides } from '../microscope/Eyepiece'
import { here, useExperiments, useLab } from '../lab'
import { Elsewhere } from '../pages'
import { Head, LogPanel, Text } from '../panels'
import { bio, useBio } from '../store'
import type { View } from '../types'
import { Workspace } from '../Workspace'
import { ModelButtons, ModelNote, nameOf, OrganismScene, setMode, StructureList } from './Viewer'

const Row = ({ k, v }: { k: string; v?: string | null }) => (v ? <div className='grid grid-cols-[104px_1fr] gap-2 border-t border-slate-100 py-1.5 text-xs'><dt className='text-slate-500'>{k}</dt><dd className='text-slate-900'>{v}</dd></div> : null)
const Chips = ({ list, onPick, italic }: { list: { slug: string; name: string }[]; onPick: (slug: string) => void; italic?: boolean }) => <div className='flex flex-wrap gap-1.5'>{list.map((x) => <button key={x.slug} type='button' onClick={() => onPick(x.slug)} className={`rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary ${italic ? 'italic' : ''}`}>{x.name}</button>)}</div>
/** Opens the free microscope with one slide already on the stage. */
export const openSlide = (slug: string) => { sessionStorage.setItem('biology-slide', slug); bio().go('microscope') }

export function OrganismPage({ slug, blood }: { slug: string; blood?: boolean }) {
  const lab = useLab(), ex = useExperiments(), q = useContent<{ organism: OrganismRecord }>(`/organisms/${encodeURIComponent(slug)}`), all = useContent<ListOf<OrganismCard>>('/organisms?limit=200'), slides = useSlides(), [rival, setRival] = useState(''), against = useContent<{ organism: OrganismRecord }>(rival ? `/organisms/${rival}` : null), { go, addLog } = useBio()
  const back: [View, string] = blood ? ['blood', 'Blood Cell Laboratory'] : ['library', lab === 'human' ? 'Human Cells' : 'Microorganism Library'], o = q.data?.organism, other = against.data?.organism
  useEffect(() => { setRival(''); setMode('normal') }, [slug])
  useEffect(() => { if (o) addLog(`Opened ${nameOf(o)}`) }, [o?.slug])
  if (q.error) return <Problem what='This model' {...q} />
  if (!o) return <Loading what='model' />
  if (!here.organism(o, lab)) return <Elsewhere what='model' />
  const experiments = o.experiments.filter((e) => ex.data?.items.some((x) => x.slug === e.slug)), related = o.related.filter((r) => here.organism(r, lab))
  const kin = (all.data?.items ?? []).filter((x) => x.slug !== slug && here.organism(x, lab) && (blood ? x.category === o.category || x.organismType === o.organismType : ['bacterium', 'virus', 'fungus', 'parasite', 'protozoan', 'helminth', 'cell'].includes(x.organismType) || x.organismType === o.organismType)), slide = slides.slides?.find((s) => o.specimens.some((x) => x.slug === s.slug))
  return (
    <Workspace title={o.scientificName} crumb={back[1]} onBack={() => go(back[0])} actions={<FavouriteButton type='organism' slug={slug} />} bar={{ cut: true }} bottom={<ModelButtons />}
      stage={{ id: `org-${slug}-${other ? 'pair' : 'one'}`, home: other ? [0, 0.5, 6.6] : [0, 0.45, 5.3], min: 0.8 }} scene={<OrganismScene organism={o} structures={o.structures} other={other} otherStructures={other?.structures} />}
      panels={[
        { id: 'overview', name: 'Overview', body: <>
          <Head title={o.commonName ?? o.scientificName} sub={o.commonName ? o.scientificName : o.categoryName} /><Text>{o.description}</Text><ModelNote organism={o} />
          <dl><Row k='Category' v={o.categoryName} /><Row k='Classification' v={o.classification} /><Row k='Shape' v={o.morphology} /><Row k='Gram reaction' v={o.gramReaction} /><Row k='Size' v={o.sizeDescription} /><Row k='Found in' v={o.habitat} /></dl>
          {!!o.characteristics?.length && <Section title='Main characteristics'><Bullets items={o.characteristics} /></Section>}
          {slide && <Section title='Under the microscope'><button type='button' onClick={() => openSlide(slide.slug)} className='flex w-full items-center gap-3 rounded-lg border border-slate-200 p-2 text-left hover:border-primary'><FieldPicture config={slide.specimenConfig} models={slides.models} um={pictureField(slide.specimenConfig)} className='h-20 w-20 rounded-full ring-2 ring-slate-800' /><span className='text-xs'><span className='block font-semibold text-slate-900'>{slide.name}</span><span className='mt-1 inline-flex items-center gap-1 font-semibold text-primary'><Microscope className='h-3.5 w-3.5' />Open slide</span></span></button></Section>}
          {o.diseases.length > 0 && <Section title='Diseases'><ul className='space-y-1'>{o.diseases.map((d) => <li key={d.slug}><button type='button' onClick={() => go('infections', d.slug)} className='w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-left text-xs hover:border-primary'><span className='font-semibold text-slate-900'>{d.name}</span><span className='line-clamp-2 text-slate-600'>{d.description}</span></button></li>)}</ul></Section>}
          {experiments.length > 0 && <Section title='Related experiments'><Chips list={experiments.map((e) => ({ slug: e.slug, name: e.title }))} onPick={(s) => go('experiments', s)} /></Section>}
          {related.length > 0 && <Section title={lab === 'human' ? 'Related cells' : 'Related organisms'}><Chips list={related.map((r) => ({ slug: r.slug, name: nameOf(r) }))} onPick={(s) => go(related.find((r) => r.slug === s)?.organismType === 'blood-cell' ? 'blood' : 'library', s)} /></Section>}
          {o.educationalNotes && <Section title='Good to know'><Text>{o.educationalNotes}</Text></Section>}
        </> },
        { id: 'disease', name: 'Structures', body: <><StructureList structures={o.structures} />{other && <><Head title={nameOf(other)} /><StructureList structures={other.structures} /></>}</> },
        { id: 'experiment', name: 'Compare', body: <>
          <label className='block text-xs text-slate-600'>Compare with<select value={rival} onChange={(e) => { setRival(e.target.value); if (e.target.value) addLog(`Compared with ${e.target.selectedOptions[0].text}`) }} className='mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900'><option value=''>Choose a second model</option>{[...new Set(kin.map((k) => k.categoryName))].map((c) => <optgroup key={c} label={c}>{kin.filter((k) => k.categoryName === c).map((k) => <option key={k.slug} value={k.slug}>{nameOf(k)}</option>)}</optgroup>)}</select></label>
          {rival && !other && <p className='text-xs text-slate-500'>{against.error || 'Loading second model…'}</p>}
          {other ? <><table className='w-full text-left text-xs'><thead><tr className='text-slate-500'><th className='py-1' /><th className='pr-2 font-semibold text-slate-900'>{nameOf(o)}</th><th className='font-semibold text-slate-900'>{nameOf(other)}</th></tr></thead><tbody>{([['Category', o.categoryName, other.categoryName], ['Shape', o.morphology, other.morphology], ['Gram', o.gramReaction, other.gramReaction], ['Size', o.sizeDescription, other.sizeDescription], ['Only here', o.structures.filter((s) => !other.structures.some((t) => t.name === s.name)).map((s) => s.name).join(', '), other.structures.filter((s) => !o.structures.some((t) => t.name === s.name)).map((s) => s.name).join(', ')], ['Shared', o.structures.filter((s) => other.structures.some((t) => t.name === s.name)).map((s) => s.name).join(', ') || 'None', '']] as const).filter((r) => r[1] || r[2]).map((r) => <tr key={r[0]} className='border-t border-slate-100 align-top'><td className='py-1.5 pr-2 text-slate-500'>{r[0]}</td><td className='py-1.5 pr-2' colSpan={r[0] === 'Shared' ? 2 : 1}>{r[1] || '–'}</td>{r[0] !== 'Shared' && <td className='py-1.5'>{r[2] || '–'}</td>}</tr>)}</tbody></table><p className='text-[11px] text-slate-500'>Both models fill the same space. Compare the sizes in the table, not on the screen.</p><Button tone='plain' onClick={() => go(blood ? 'blood' : 'library', other.slug)}>Open {nameOf(other)}<ArrowRight className='h-3.5 w-3.5' /></Button></> : null}
        </> },
        { id: 'observations', name: 'Log', body: <LogPanel /> },
      ]} />
  )
}
