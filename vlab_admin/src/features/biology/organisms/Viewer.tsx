/** Interactive viewer shared by the organism pages and the exploring experiments. */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Box, Layers2, RotateCcw, Rotate3d, Scissors, Tag as TagIcon } from 'lucide-react'
import { Note, Section } from '../components/ui'
import type { OrganismCard, OrganismRecord, OrganismStructure } from '../content'
import type { ModelView } from '../scene/model'
import { Tag } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { bio, useBio } from '../store'
import { OrganismModel } from './Organism'

export const nameOf = (o: { scientificName: string; commonName: string | null }) => o.commonName ?? o.scientificName
export const setMode = (mode: ModelView) => { const s = bio(); s.set({ mode, section: { ...s.section, on: mode === 'section' } }) }
/** Lights up one structure. Inner parts need an open view. */
export function selectStructure(id: string, list: OrganismStructure[]) {
  const s = bio(), on = s.structure === id, x = list.find((q) => q.mesh === id)
  s.set({ structure: on ? null : id })
  if (!on && x) { s.addLog(`Selected ${x.name}`); if (s.mode === 'normal') setMode('structure') }
}
/** The buttons under every microscopic model. */
export function ModelButtons() {
  const { mode, spin, labels, set, resetViewer } = useBio()
  const B = ({ on, icon: I, children, onClick }: { on?: boolean; icon: typeof Box; children: string; onClick: () => void }) => <button type='button' aria-pressed={on} onClick={onClick} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${on ? 'bg-primary text-white' : 'text-slate-700 hover:bg-slate-100'}`}><I className='h-3.5 w-3.5' />{children}</button>
  return (
    <div role='toolbar' aria-label='Model view' className='pointer-events-auto flex max-w-full flex-wrap justify-center gap-0.5 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm'>
      <B icon={Box} on={mode === 'normal'} onClick={() => setMode('normal')}>Normal View</B><B icon={Layers2} on={mode === 'structure'} onClick={() => setMode('structure')}>Structure View</B><B icon={Scissors} on={mode === 'section'} onClick={() => setMode(mode === 'section' ? 'normal' : 'section')}>Cross Section</B>
      <B icon={Rotate3d} on={spin} onClick={() => set({ spin: !spin })}>360° View</B><B icon={TagIcon} on={labels} onClick={() => set({ labels: !labels })}>{labels ? 'Labels ON' : 'Labels OFF'}</B><B icon={RotateCcw} onClick={() => { resetViewer(); setMode('normal') }}>Reset Camera</B>
    </div>
  )
}
/** Reports when the student has turned the model far enough to see another side. */
export function Turned({ onTurn }: { onTurn: () => void }) {
  const { camera } = useThree(), start = useRef<number | null>(null), sum = useRef(0)
  useFrame(() => { const a = Math.atan2(camera.position.x, camera.position.z); if (start.current !== null) { const d = Math.abs(Math.atan2(Math.sin(a - start.current), Math.cos(a - start.current))); sum.current += d; if (sum.current > 0.7) { sum.current = -1e9; onTurn() } } start.current = a })
  return null
}
export function OrganismScene({ organism, structures, other, otherStructures }: { organism: OrganismCard; structures: OrganismStructure[]; other?: OrganismCard | null; otherStructures?: OrganismStructure[] }) {
  const { mode, spin, labels, structure, hidden } = useBio(), names = useMemo(() => Object.fromEntries(structures.filter((s) => s.mesh).map((s) => [s.mesh!, s.name])), [structures])
  const pick = useMemo(() => (id: string) => { if (names[id]) selectStructure(id, structures) }, [names, structures]), pickOther = useMemo(() => (id: string) => { if (otherStructures?.some((s) => s.mesh === id)) selectStructure(id, otherStructures) }, [otherStructures])
  const cam = organism.cameraConfig as { position?: [number, number, number]; target?: [number, number, number] } | null, look = useBio((s) => s.look)
  useEffect(() => { if (cam?.target) look({ focus: cam.target }) }, [organism.slug])
  return (
    <group>
      <OrganismModel organism={organism} view={mode} selected={structure} hidden={hidden} labels={labels && !other} names={names} onPick={pick} spin={spin} offset={other ? [-1.3, 0, 0] : [0, 0, 0]} scale={other ? 0.95 : 1} />
      {other && <><OrganismModel organism={other} view={mode} selected={structure} hidden={hidden} onPick={pickOther} spin={spin} offset={[1.3, 0, 0]} scale={0.95} /><Tag at={[-1.3, 1.35, 0]}>{nameOf(organism)}</Tag><Tag at={[1.3, 1.35, 0]}>{nameOf(other)}</Tag></>}
      {other ? <><group position={[-1.3, 0, 0]}><Pedestal y={-1.35} r={1.1} /></group><group position={[1.3, 0, 0]}><Pedestal y={-1.35} r={1.1} /></group></> : <Pedestal y={-1.35} r={1.3} />}
    </group>
  )
}
export function StructureList({ structures }: { structures: OrganismStructure[] }) {
  const structure = useBio((s) => s.structure)
  if (!structures.length) return null
  return (
    <Section title='Structures'>
      <ul className='space-y-1'>{structures.map((s) => { const on = s.mesh !== null && s.mesh === structure; return <li key={s.id}><button type='button' aria-pressed={on} onClick={() => s.mesh && selectStructure(s.mesh, structures)} className={`w-full rounded-md border px-2.5 py-1.5 text-left text-xs transition ${on ? 'border-primary bg-red-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}><span className='font-semibold text-slate-900'>{s.name}</span>{on && <span className='mt-1 block space-y-1 leading-relaxed text-slate-700'><span className='block'>{s.description}</span>{s.biologicalFunction && <span className='block'><strong>Function:</strong> {s.biologicalFunction}</span>}</span>}</button></li> })}</ul>
    </Section>
  )
}
export const ModelNote = ({ organism: o }: { organism: Pick<OrganismCard, 'fileUrl' | 'metadata'> }) => (o.fileUrl && !o.metadata?.illustrative ? null : <Note>Illustrative model built from published size and shape data. Colours are chosen for clarity.</Note>)
export const recordCard = (o: OrganismRecord) => o as OrganismCard
