/** Compound microscope with all named parts. The parts follow the controls: nosepiece, stage, knobs, iris and lamp. */
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { OBJECTIVES } from '@biology/engines/microscopeEngine.js'
import { Callouts, createModel, ModelContext, Part } from '../scene/model'
import { Tube, useGeometry } from '../scene/parts'

export const PARTS: Record<string, { name: string; text: string }> = {
  eyepiece: { name: 'Eyepiece', text: 'Enlarges the image of the objective 10 times.' }, body: { name: 'Body tube', text: 'Holds the prisms that lead light to the eye.' }, nosepiece: { name: 'Nosepiece', text: 'Turns to bring another objective into place.' }, objectives: { name: 'Objectives', text: '4×, 10×, 40× and 100× oil. They collect light from the specimen.' }, arm: { name: 'Arm', text: 'Joins head and base. Carry the microscope here.' },
  stage: { name: 'Stage', text: 'Table for the slide. It moves in two directions.' }, clips: { name: 'Stage clips', text: 'Hold the slide in place.' }, condenser: { name: 'Condenser', text: 'Gathers light into a cone on the specimen.' }, iris: { name: 'Iris diaphragm', text: 'A narrow opening gives more contrast and depth, but less detail.' }, lamp: { name: 'Light source', text: 'Lamp in the base with adjustable brightness.' },
  coarse: { name: 'Coarse focus knob', text: 'Moves the stage fast. Use it only at low power.' }, fine: { name: 'Fine focus knob', text: 'Moves the stage in tiny steps for a sharp image.' }, base: { name: 'Base', text: 'Heavy foot that keeps the microscope steady.' },
}
const White = () => <meshPhysicalMaterial color='#f1f4f5' roughness={0.35} clearcoat={0.5} />
const Dark = () => <meshStandardMaterial color='#27333b' roughness={0.45} metalness={0.25} />
const Metal = () => <meshStandardMaterial color='#cfd7dc' roughness={0.22} metalness={0.9} />
const Cyl = ({ p = [0, 0, 0], r, r2 = r, h, rot, children, seg = 40 }: { p?: [number, number, number]; r: number; r2?: number; h: number; rot?: [number, number, number]; children: React.ReactNode; seg?: number }) => <mesh position={p} rotation={rot}><cylinderGeometry args={[r2, r, h, seg]} />{children}</mesh>
export interface ScopeState { objective: number; z: number; x: number; y: number; lamp: number; iris: number; slide: string | null; oil: boolean }

export function Scope3D({ state, labels, selected, onPick, onObjective }: { state: ScopeState; labels: boolean; selected: string | null; onPick: (id: string) => void; onObjective: (power: number) => void }) {
  const nose = useRef<THREE.Group>(null), stage = useRef<THREE.Group>(null), slide = useRef<THREE.Group>(null), coarse = useRef<THREE.Group>(null), fine = useRef<THREE.Group>(null)
  const anchors = useMemo(() => new Map<string, THREE.Object3D>(), []), model = useMemo(() => createModel({ selected, onPick, anchors }), [selected, onPick, anchors]), names = useMemo(() => Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, v.name])), [])
  const index = OBJECTIVES.findIndex((o) => o.power === state.objective), s = useRef(state)
  s.current = state
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 8), q = s.current
    if (nose.current) { const want = -index * (Math.PI / 2); let d = want - nose.current.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); nose.current.rotation.y += d * k }
    if (stage.current) stage.current.position.y += (-0.0009 * q.z - stage.current.position.y) * k
    if (slide.current) slide.current.position.set(-q.x * 0.00012, 0, -q.y * 0.00008)
    if (coarse.current) coarse.current.rotation.x = q.z * 0.03
    if (fine.current) fine.current.rotation.x = q.z * 0.7
  })
  const arm = useGeometry(() => { const c = new THREE.CatmullRomCurve3([[0, 0.12, -0.5], [0, 0.6, -0.62], [0, 1.15, -0.6], [0, 1.5, -0.42], [0, 1.6, -0.1]].map((p) => new THREE.Vector3(...p))), shape = new THREE.Shape(); const w = 0.13, d = 0.11; shape.moveTo(-w, -d); shape.lineTo(w, -d); shape.quadraticCurveTo(w + 0.03, 0, w, d); shape.lineTo(-w, d); shape.quadraticCurveTo(-w - 0.03, 0, -w, -d); return new THREE.ExtrudeGeometry(shape, { steps: 50, extrudePath: c }) }, [])
  const beam = 0.1 + state.lamp * 0.4
  return (
    <ModelContext.Provider value={model}>
      <group position={[0, -1.05, 0.05]}>
        <Part id='base' at={[-0.42, 0.06, 0.3]}><RoundedBox args={[0.92, 0.17, 1.25]} radius={0.07} position={[0, 0.02, -0.05]}><White /></RoundedBox><RoundedBox args={[0.6, 0.05, 0.3]} radius={0.02} position={[0, 0.1, -0.5]}><Dark /></RoundedBox></Part>
        <Part id='arm' at={[0.12, 1.15, -0.62]}><mesh geometry={arm}><White /></mesh></Part>
        <Part id='lamp' at={[0.12, 0.2, 0.2]}><Cyl p={[0, 0.15, 0.12]} r={0.17} r2={0.14} h={0.12}><Dark /></Cyl><Cyl p={[0, 0.215, 0.12]} r={0.105} h={0.012}><meshStandardMaterial color='#fff7d6' emissive='#ffe9a8' emissiveIntensity={0.2 + state.lamp * 2.4} /></Cyl></Part>
        <mesh position={[0, 0.42, 0.12]}><cylinderGeometry args={[0.03 + 0.05 * state.iris, 0.1, 0.4, 32, 1, true]} /><meshBasicMaterial color='#ffdf7a' transparent opacity={beam * 0.55} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <group ref={stage}>
          <Part id='condenser' at={[-0.12, 0.66, 0.24]}><Cyl p={[0, 0.7, 0.12]} r={0.11} r2={0.15} h={0.13}><Metal /></Cyl><Cyl p={[0, 0.775, 0.12]} r={0.07} h={0.02}><meshPhysicalMaterial color='#dff1f7' roughness={0.05} clearcoat={1} /></Cyl></Part>
          <Part id='iris' at={[0.2, 0.61, 0.16]}><Cyl p={[0, 0.61, 0.12]} r={0.165} h={0.045}><Dark /></Cyl><group rotation={[0, 0.6 + state.iris, 0]} position={[0, 0.61, 0.12]}><Cyl p={[0.22, 0, 0]} r={0.014} h={0.13} rot={[0, 0, Math.PI / 2]}><Metal /></Cyl></group></Part>
          <Part id='stage' at={[-0.42, 0.85, 0.35]}><RoundedBox args={[1.0, 0.045, 0.78]} radius={0.02} position={[0, 0.83, 0.08]}><Dark /></RoundedBox><Cyl p={[0, 0.854, 0.12]} r={0.07} h={0.004}><meshBasicMaterial color='#fff3c4' /></Cyl><RoundedBox args={[0.2, 0.09, 0.3]} radius={0.02} position={[0, 0.79, -0.4]}><Dark /></RoundedBox></Part>
          <Part id='clips' at={[0.34, 0.88, 0.02]}>{[-1, 1].map((k) => <group key={k}><Cyl p={[k * 0.36, 0.87, -0.12]} r={0.03} h={0.04}><Metal /></Cyl><Tube pts={[[k * 0.36, 0.89, -0.12], [k * 0.34, 0.9, 0.0], [k * 0.27, 0.872, 0.12], [k * 0.22, 0.874, 0.16]]} r={0.012} color='#cfd7dc' rough={0.25} /></group>)}</Part>
          {state.slide && <group ref={slide}><RoundedBox args={[0.66, 0.012, 0.22]} radius={0.004} position={[0, 0.862, 0.12]}><meshPhysicalMaterial color='#dcf1f6' transparent opacity={0.6} roughness={0.05} clearcoat={1} /></RoundedBox><mesh position={[0.25, 0.87, 0.12]}><boxGeometry args={[0.13, 0.004, 0.215]} /><meshStandardMaterial color='#ffffff' /></mesh><mesh position={[0, 0.87, 0.12]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.5, 0.8, 1]}><circleGeometry args={[0.06, 32]} /><meshStandardMaterial color='#c06a94' transparent opacity={0.7} /></mesh>{state.oil && <mesh position={[0, 0.873, 0.12]} scale={[1, 0.25, 1]}><sphereGeometry args={[0.03, 20, 12]} /><meshPhysicalMaterial color='#f2cf6b' transparent opacity={0.8} roughness={0.02} clearcoat={1} /></mesh>}</group>}
        </group>
        <group position={[0, 1.42, 0.02]} rotation={[0.2, 0, 0]}>
          <Part id='nosepiece' at={[-0.2, 0.0, 0.1]}><Cyl p={[0, 0.03, 0]} r={0.24} r2={0.2} h={0.1}><Dark /></Cyl></Part>
          <Part id='objectives' at={[0.1, -0.24, 0.2]}>
            <group ref={nose}>{OBJECTIVES.map((o, i) => { const a = i * (Math.PI / 2), l = [0.17, 0.24, 0.34, 0.37][i]; return (
              <group key={o.power} rotation={[0, a, 0]}><group position={[0, -0.02, 0.13]} rotation={[-0.2, 0, 0]} onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); onObjective(o.power) }}>
                <Cyl p={[0, -l * 0.32, 0]} r={0.062} h={l * 0.7}><Metal /></Cyl><Cyl p={[0, -l * 0.5, 0]} r={0.0635} h={0.028}><meshStandardMaterial color={o.color} roughness={0.4} /></Cyl><Cyl p={[0, -l * 0.82, 0]} r={0.026} r2={0.06} h={l * 0.36}><Metal /></Cyl>
              </group></group>) })}</group>
          </Part>
        </group>
        <Part id='body' at={[0.19, 1.66, 0.1]}><RoundedBox args={[0.42, 0.24, 0.56]} radius={0.08} position={[0, 1.62, 0.02]}><White /></RoundedBox><RoundedBox args={[0.34, 0.2, 0.26]} radius={0.06} position={[0, 1.79, 0.16]} rotation={[0.6, 0, 0]}><White /></RoundedBox></Part>
        <Part id='eyepiece' at={[-0.14, 2.12, 0.42]}>{[-0.105, 0.105].map((x) => <group key={x} position={[x, 1.86, 0.25]} rotation={[0.75, 0, 0]}><Cyl p={[0, 0.12, 0]} r={0.07} h={0.24}><White /></Cyl><Cyl p={[0, 0.28, 0]} r={0.08} h={0.1}><Dark /></Cyl><Cyl p={[0, 0.35, 0]} r={0.078} r2={0.09} h={0.05}><meshStandardMaterial color='#141b20' roughness={0.9} /></Cyl><Cyl p={[0, 0.377, 0]} r={0.052} h={0.004}><meshPhysicalMaterial color='#8fc3d6' roughness={0.04} clearcoat={1} /></Cyl></group>)}</Part>
        <Part id='coarse' at={[0.32, 0.42, -0.5]}><group ref={coarse} position={[0, 0.42, -0.57]}>{[-1, 1].map((k) => <Cyl key={k} p={[k * 0.21, 0, 0]} r={0.125} h={0.12} rot={[0, 0, Math.PI / 2]} seg={28}><Dark /></Cyl>)}</group></Part>
        <Part id='fine' at={[0.4, 0.42, -0.55]}><group ref={fine} position={[0, 0.42, -0.57]}>{[-1, 1].map((k) => <group key={k}><Cyl p={[k * 0.31, 0, 0]} r={0.07} h={0.09} rot={[0, 0, Math.PI / 2]} seg={20}><Metal /></Cyl><mesh position={[k * 0.357, 0.04, 0]}><sphereGeometry args={[0.012, 10, 8]} /><meshStandardMaterial color='#0d9488' /></mesh></group>)}</group></Part>
      </group>
      {labels && <Callouts names={names} selected={selected} onPick={onPick} anchors={anchors} always />}
    </ModelContext.Provider>
  )
}
