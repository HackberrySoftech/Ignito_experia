import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { findDisease } from '../diseases/catalogue'
import { Tool } from '../instruments/models'
import { OrganModel } from '../scene/OrganModel'
import { Drape, newWound, SkinSlab, Stitches } from '../scene/wound'
import type { V3 } from '../types'
import { amount, ease, Move, operation, OpField, useOp } from './run'

const OP = 'appendectomy', SOURCE = { type: 'glb' as const, file: 'appendix.glb' }, FX = findDisease('appendicitis')!.fx
const K = 0.92, O: V3 = [-0.42, 0.24, -0.62], at = (p: V3): V3 => [p[0] * K + O[0], p[1] * K + O[1], p[2] * K + O[2]]
const BASE = at([0.24, -0.24, 0.06]), TIP = at([0.92, -0.31, -0.3]), L = 2.1
const a = (id: string) => ease(amount(OP, id))
function Scene() {
  const { a: now } = useOp(OP), wound = useRef(newWound()), offsets = useRef<Record<string, THREE.Vector3>>({ VermiformAppendix: new THREE.Vector3(), Mesoappendix: new THREE.Vector3() })
  useFrame(() => {
    const w = wound.current, close = Math.min(1, a('close') * 1.8)
    w.prep = a('prepare'); w.cut = a('incise'); w.open = (0.12 * a('incise') + 0.88 * a('expose')) * (1 - close); w.red = 0.4 * a('incise')
    const r = a('remove'), up = Math.min(1, r * 2), side = Math.max(0, r * 2 - 1)
    for (const k of ['VermiformAppendix', 'Mesoappendix']) offsets.current[k].set(0.25 * up + 0.75 * side, 0.12 * up - 0.1 * side, 1.3 * up)
  })
  const clamp = now('clamp') > 0.5 && now('divide') < 0.95, held = now('expose') > 0.6 && now('close') < 0.15, gone = now('close') > 0.05
  return (
    <group>
      <group position={O} scale={K}><OrganModel source={SOURCE} fx={FX} severity={0.95} offsets={offsets} hidden={gone ? ['VermiformAppendix', 'Mesoappendix'] : undefined} /></group>
      <mesh position={[0, 0, -1.3]}><planeGeometry args={[3.2, 2.3]} /><meshStandardMaterial color='#6b1f22' roughness={0.7} /></mesh>
      <group position={[0, 0, 0.42]}><SkinSlab state={wound} w={3.1} h={2.3} length={L} width={0.62} depth={0.3} /><Stitches length={L * 0.94} count={9} shown={Math.max(0, (now('close') - 0.45) / 0.55)} tails={false} /></group>
      <group position={[0, 0, 0.42]}><Drape w={3.9} h={2.75} hole={[2.9, 2.1]} /></group>
      {now('ligate') > 0.6 && [0, 0.05].map((d) => <mesh key={d} position={[BASE[0] - 0.08 + d, BASE[1], BASE[2] - 0.02]} rotation={[0, Math.PI / 2, 0.2]}><torusGeometry args={[0.1, 0.012, 10, 36]} /><meshStandardMaterial color='#1d2b52' /></mesh>)}
      {clamp && <group position={[BASE[0] + 0.1, BASE[1], BASE[2] + 0.08]} rotation={[0.7, 0, -0.5]} scale={0.6}><Tool id='hemostat' /></group>}
      {held && [1, -1].map((s) => <Move key={s} f={(g) => g.position.set(-0.1, s * 0.66, 0.5)}><group rotation={[0.5 * s, 0, s > 0 ? 0 : Math.PI]} scale={0.6}><Tool id='retractor' /></group></Move>)}
      <OpField op={OP} targets={[{ name: 'Incision site', at: [-0.1, 0, 0.5] }, ...(now('expose') > 0.95 && !gone ? [{ name: 'Appendix base', at: BASE }, { name: 'Appendix tip', at: TIP }, { name: 'Caecum', at: at([-0.3, 0.05, 0.45]) }] : [])]} />
    </group>
  )
}
export const Appendectomy = operation(OP, ['drill', 'syringe'], {
  aim: 'Practise the order of an open appendectomy and the reason for each stage.', steps: ['Read the current step in the Procedure tab.', 'Choose the instrument from the tray.', 'Drag it onto the right structure.', 'Read the result, then go on to the next step.'],
  theory: ['Appendicitis usually starts when the opening of the appendix is blocked.', 'The blood supply is controlled before anything is cut.', 'The stump is tied so bowel contents cannot leak.', 'Educational simulation only. It does not teach clinical technique.'] },
  Scene, { camera: { home: [0, 0.35, 5.1], target: [0, -0.28, 0.1] } })
