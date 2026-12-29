import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Note, Section, Stat } from '../components/ui'
import { Tool } from '../instruments/models'
import { OrganModel } from '../scene/OrganModel'
import { lumpy, seeded, Tag, useGeometry } from '../scene/parts'
import { Pedestal } from '../scene/Stage'
import { Drape, newWound, SkinSlab, Stitches } from '../scene/wound'
import type { V3 } from '../types'
import { amount, ease, Move, operation, OpField, useOp } from './run'

const OP = 'wound-suturing', SOURCE = { type: 'glb' as const, file: 'skin.glb' }, a = (id: string) => ease(amount(OP, id)), L = 1.35, TOP = 0.5
export const HEALING = [
  { from: 0, day: 0, name: 'Haemostasis', text: 'Platelets and fibrin form a clot within minutes and seal the wound.' }, { from: 0.15, day: 1, name: 'Inflammation', text: 'White blood cells clear bacteria and debris. The edges are red, warm and swollen for some days.' },
  { from: 0.45, day: 5, name: 'Proliferation', text: 'New vessels, collagen and epithelium fill and cover the wound. Stitches come out at about day 7 to 14.' }, { from: 0.78, day: 21, name: 'Remodelling', text: 'Collagen is rearranged for months. The scar becomes paler and reaches about 80 % of normal strength.' },
]
const stage = (h: number) => [...HEALING].reverse().find((s) => h >= s.from)!
const days = (h: number) => (h < 0.15 ? h / 0.15 : h < 0.45 ? 1 + ((h - 0.15) / 0.3) * 4 : h < 0.78 ? 5 + ((h - 0.45) / 0.33) * 16 : 21 + ((h - 0.78) / 0.22) * 159)
const heal = () => amount(OP, 'heal')
function Scene() {
  const { a: now } = useOp(OP), h = heal(), state = useRef(newWound({ cut: 1, open: 0.34, red: 1.2 })), grit = useGeometry(() => lumpy(0.022, 0.4, 3, 1), [])
  const dirt = useMemo(() => { const r = seeded(8); return Array.from({ length: 26 }, (_, i) => ({ at: [(r() - 0.5) * L * 0.75, (r() - 0.5) * 0.22, i < 18 ? 0.02 + r() * 0.02 : -0.12] as V3, k: 0.6 + r() })) }, [])
  useFrame(() => {
    const w = state.current, t = heal(), s = amount(OP, 'suture')
    w.prep = 0.7 * a('clean') * (1 - Math.min(1, t * 3)); w.open = 0.34 * (1 - s) ; w.cut = 1
    w.red = (1.2 - 0.5 * a('clean')) * (1 - 0.45 * s) + (t > 0 ? 0.5 * Math.sin(Math.min(1, t / 0.5) * Math.PI) : 0) - 0.75 * t; w.red = Math.max(0, w.red)
    w.scar = Math.max(0, (t - 0.5) / 0.5)
  })
  const covered = now('dress') > 0.5 && h < 0.06
  return (
    <group>
      <group scale={1.0}><OrganModel source={SOURCE} /></group>
      <group position={[0, TOP, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <SkinSlab state={state} w={1.9} h={1.46} length={L} width={0.45} depth={0.16} ragged={0.5} />
        <group position={[0, 0, -0.2]}><Drape w={1.86} h={1.42} hole={[1.7, 1.26]} color='#d9a084' depth={0.16} /></group>
        <mesh position={[0, 0, -0.15]} scale={[L * 0.5, 0.2, 1]}><circleGeometry args={[1, 40]} /><meshStandardMaterial color='#7c1a1f' roughness={0.35} /></mesh>
        {dirt.map((d, i) => { const left = i % 2 ? 1 - now('clean') : 1 - now('debride'); return left > 0.05 && <mesh key={i} geometry={grit} position={d.at} scale={d.k * left}><meshStandardMaterial color={i % 3 ? '#4a3a28' : '#6b5a3c'} roughness={0.9} /></mesh> })}
        {h < 0.6 && <Stitches length={L} count={7} shown={amount(OP, 'suture')} tails={now('trim') < 0.5} bite={0.13} />}
      </group>
      {covered && <group position={[0, TOP + 0.05, 0]} scale={[2.6, 1.6, 2]}><Tool id='dressing' /></group>}
      {h > 0 && h < 0.06 && <Move f={(g) => g.position.set(0, TOP + 0.1 + heal() * 8, 0)}><group scale={[2.6, 1.6, 2]}><Tool id='dressing' /></group></Move>}
      {h > 0 && <Tag at={[0, TOP + 0.62, 0]} className='!text-sm'>Day {Math.round(days(h))}: {stage(h).name}</Tag>}
      <Pedestal y={-1.05} />
      <OpField op={OP} hideTool={['dress', 'heal']} targets={[{ name: 'Wound', at: [0, TOP + 0.04, 0] }, now('dress') > 0.95 && h === 0 ? { name: 'Dressing', at: [0.55, TOP + 0.12, 0.2] as V3 } : { name: 'Healthy skin', at: [0.75, TOP + 0.02, 0.5] as V3 }]} />
    </group>
  )
}
function Readings() {
  useOp(OP)
  const h = heal(), now = h > 0 ? stage(h) : null
  return <>{now && <><div className='grid grid-cols-2 gap-2'><Stat label='Healing time' value={`Day ${Math.round(days(h))}`} /><Stat label='Wound strength' value={Math.round(80 * THREE.MathUtils.smoothstep(h, 0.35, 1))} unit='% of normal' /></div><Note><strong>{now.name}.</strong> {now.text}</Note></>}<Section title='Stages of healing'><ol className='space-y-1.5 text-xs text-slate-700'>{HEALING.map((s) => <li key={s.name} className={now?.name === s.name ? 'font-semibold text-primary' : ''}>{s.name}: from day {s.day}</li>)}</ol></Section></>
}
export const Wound = operation(OP, ['drill', 'syringe'], {
  aim: 'Clean, close and dress a skin wound, then follow how it heals.', steps: ['Clean before anything else.', 'Remove the remaining debris.', 'Suture, trim and dress the wound.', 'Remove the dressing to watch healing in fast motion.'],
  theory: ['Cleaning lowers the risk of infection more than any other step.', 'Edges should meet without tension, because tight stitches cut off the blood supply.', 'Healing has four overlapping stages: haemostasis, inflammation, proliferation and remodelling.', 'Educational simulation only.'] },
  Scene, { Readings, camera: { home: [0, 2.6, 3.9], target: [0, 0.0, 0] } })
