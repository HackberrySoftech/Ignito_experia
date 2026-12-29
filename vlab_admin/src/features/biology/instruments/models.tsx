/**
 * Instrument models. No instrument GLBs were supplied, so these are built in code.
 * The working tip (or the base of a container) is at the origin and the handle points up (+Y); length ≈ 1.2.
 */
import { useMemo, type ReactNode } from 'react'
import * as THREE from 'three'
import type { V3 } from '../types'
import { Tube, useGeometry } from '../scene/parts'

const Steel = ({ dark }: { dark?: boolean }) => <meshStandardMaterial color={dark ? '#8794a0' : '#d5dde3'} metalness={0.92} roughness={0.24} />
const Plastic = ({ c = '#2c3e4a', r = 0.45 }: { c?: string; r?: number }) => <meshStandardMaterial color={c} roughness={r} />
const Glass = ({ c = '#dff3f8', o = 0.3 }: { c?: string; o?: number }) => <meshPhysicalMaterial color={c} transparent opacity={o} roughness={0.05} clearcoat={1} side={THREE.DoubleSide} depthWrite={false} />
const Cyl = ({ y, h, r, r2 = r, children, at = [0, 0] }: { y: number; h: number; r: number; r2?: number; children: ReactNode; at?: [number, number] }) => <mesh position={[at[0], y + h / 2, at[1]]}><cylinderGeometry args={[r2, r, h, 28]} />{children}</mesh>
const Box = ({ p, s, rot, children }: { p: V3; s: V3; rot?: V3; children: ReactNode }) => <mesh position={p} rotation={rot}><boxGeometry args={s} />{children}</mesh>
function Lathe({ pts, children }: { pts: [number, number][]; children: ReactNode }) {
  const g = useGeometry(() => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 40), [JSON.stringify(pts)])
  return <mesh geometry={g}>{children}</mesh>
}
function Blade({ pts, depth, at = [0, 0, 0], children }: { pts: [number, number][]; depth: number; at?: V3; children: ReactNode }) {
  const g = useGeometry(() => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.004, bevelThickness: depth * 0.4, bevelSegments: 2 }); e.translate(0, 0, -depth / 2); return e }, [JSON.stringify(pts), depth])
  return <mesh geometry={g} position={at}>{children}</mesh>
}
/** Two crossed arms with finger rings: scissors and hemostat. */
function Crossed({ jaw, spread, blade }: { jaw: number; spread: number; blade: boolean }) {
  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s} position={[0, jaw, s * 0.014]} rotation={[0, 0, s * spread]}>
          {blade ? <Blade pts={[[0, -jaw], [s * 0.035, -jaw * 0.7], [s * 0.045, 0.04], [-s * 0.03, 0.04], [-s * 0.012, -jaw * 0.6]]} depth={0.012}><Steel /></Blade>
            : <><mesh position={[s * 0.012, -jaw / 2, 0]}><cylinderGeometry args={[0.03, 0.012, jaw, 12]} /><Steel /></mesh>{[0.25, 0.4, 0.55, 0.7].map((k) => <Box key={k} p={[-s * 0.008, -jaw * k, 0]} s={[0.02, 0.008, 0.03]}><Steel dark /></Box>)}</>}
          <Tube pts={[[0, 0, 0], [-s * 0.05, 0.25, 0], [-s * 0.09, 0.52, 0]]} r={0.022} color='#d5dde3' rough={0.25} />
          <mesh position={[-s * 0.13, 0.62, 0]} scale={[0.8, 1.05, 1]}><torusGeometry args={[0.1, 0.02, 12, 36]} /><Steel /></mesh>
          {!blade && <Box p={[-s * 0.045, 0.5, 0]} s={[0.07, 0.03, 0.012]}><Steel dark /></Box>}
        </group>
      ))}
      <mesh position={[0, jaw, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.028, 0.028, 0.06, 20]} /><Steel dark /></mesh>
    </group>
  )
}
const needle = Array.from({ length: 12 }, (_, i) => { const a = -Math.PI * 0.5 + (i / 11) * Math.PI; return [Math.cos(a) * 0.2 - 0.0, Math.sin(a) * 0.2 + 0.2, 0] as V3 })

function Syringe({ fill = 0, liquid = '#8f1420' }: { fill?: number; liquid?: string }) {
  return (
    <group>
      <Cyl y={0} h={0.34} r={0.004} r2={0.006}><Steel /></Cyl><Cyl y={0.33} h={0.07} r={0.02} r2={0.04}><Plastic c='#4aa3c7' /></Cyl>
      <Cyl y={0.4} h={0.5} r={0.075}><Glass o={0.35} /></Cyl>
      {fill > 0.01 && <Cyl y={0.41} h={0.44 * fill} r={0.068}><meshStandardMaterial color={liquid} roughness={0.2} /></Cyl>}
      <Cyl y={0.41 + 0.44 * fill} h={0.045} r={0.07}><Plastic c='#1f2a30' /></Cyl><Cyl y={0.45 + 0.44 * fill} h={0.46} r={0.02}><Plastic c='#e8eef1' /></Cyl>
      <Cyl y={0.9 + 0.44 * fill} h={0.025} r={0.075}><Plastic c='#e8eef1' /></Cyl><Box p={[0, 0.905, 0]} s={[0.28, 0.02, 0.09]}><Plastic c='#e8eef1' /></Box>
      {Array.from({ length: 9 }, (_, i) => <Box key={i} p={[0, 0.45 + i * 0.048, 0.076]} s={[i % 2 ? 0.03 : 0.055, 0.004, 0.002]}><Plastic c='#26343d' /></Box>)}
    </group>
  )
}
function Tubes({ fill = 0, color = '#7a0f1c' }: { fill?: number; color?: string }) {
  const profile: [number, number][] = [[0, 0], [0.04, 0.012], [0.062, 0.045], [0.066, 0.08], [0.066, 0.78], [0.075, 0.8]]
  return (
    <group>
      <Lathe pts={profile}><Glass /></Lathe>
      {fill > 0.01 && <Lathe pts={[[0, 0.008], [0.036, 0.018], [0.058, 0.05], [0.061, 0.08], [0.061, 0.08 + 0.55 * fill], [0, 0.08 + 0.55 * fill]]}><meshStandardMaterial color={color} roughness={0.25} /></Lathe>}
      <Cyl y={0.78} h={0.13} r={0.082}><Plastic c='#7b4bb0' /></Cyl><Cyl y={0.3} h={0.26} r={0.0685}><Plastic c='#f7f7f2' /></Cyl>
    </group>
  )
}
function Microscope() {
  return (
    <group position={[0, 0, 0.1]}>
      <Box p={[0, 0.05, -0.05]} s={[0.46, 0.1, 0.62]}><Plastic c='#e9eef0' /></Box><Box p={[0, 0.5, -0.28]} s={[0.13, 0.85, 0.15]}><Plastic c='#e9eef0' /></Box><Box p={[0, 0.92, -0.14]} s={[0.15, 0.13, 0.42]}><Plastic c='#e9eef0' /></Box>
      <Box p={[0, 0.4, 0]} s={[0.36, 0.03, 0.34]}><Plastic c='#1d2a31' /></Box><Box p={[0, 0.42, 0.02]} s={[0.24, 0.006, 0.08]}><Glass c='#bfe6f0' o={0.6} /></Box><Cyl y={0.1} h={0.08} r={0.07}><meshStandardMaterial color='#fff3c4' emissive='#ffe9a0' emissiveIntensity={1.2} /></Cyl>
      <mesh position={[0, 0.82, 0.0]}><cylinderGeometry args={[0.1, 0.085, 0.07, 28]} /><Plastic c='#1d2a31' /></mesh>
      {[[-0.4, 0.3], [0, 0.34], [0.4, 0.26]].map(([a, l], i) => <group key={i} position={[a * 0.12, 0.79, 0.0]} rotation={[0, 0, a * 1.3]}><mesh position={[0, -l / 2, 0]}><cylinderGeometry args={[0.035, 0.022, l, 20]} /><Steel /></mesh></group>)}
      <group position={[0, 0.98, 0.02]} rotation={[0.7, 0, 0]}><mesh position={[0, 0.17, 0]}><cylinderGeometry args={[0.05, 0.06, 0.34, 24]} /><Plastic c='#e9eef0' /></mesh><mesh position={[0, 0.38, 0]}><cylinderGeometry args={[0.06, 0.05, 0.09, 24]} /><Plastic c='#141d22' /></mesh></group>
      {[1, -1].map((s) => <mesh key={s} position={[s * 0.1, 0.3, -0.28]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.075, 0.075, 0.07, 28]} /><Plastic c='#1d2a31' /></mesh>)}
    </group>
  )
}
function Defibrillator() {
  return (
    <group>
      {[-0.2, 0.2].map((x) => <group key={x} position={[x, 0, 0]}><Cyl y={0} h={0.035} r={0.15}><Steel /></Cyl><Cyl y={0.035} h={0.09} r={0.155} r2={0.12}><Plastic c='#d8473d' /></Cyl><Box p={[0, 0.24, 0]} s={[0.25, 0.07, 0.08]}><Plastic c='#27343c' /></Box><Cyl y={0.12} h={0.1} r={0.035} at={[-0.09, 0]}><Plastic c='#27343c' /></Cyl><Cyl y={0.12} h={0.1} r={0.035} at={[0.09, 0]}><Plastic c='#27343c' /></Cyl></group>)}
      <Tube pts={[[-0.2, 0.28, 0], [-0.24, 0.5, -0.1], [-0.05, 0.62, -0.2], [0, 0.75, -0.25]]} r={0.014} color='#27343c' /><Tube pts={[[0.2, 0.28, 0], [0.24, 0.5, -0.1], [0.05, 0.62, -0.2], [0, 0.75, -0.25]]} r={0.014} color='#27343c' />
    </group>
  )
}

export function Tool({ id, fill }: { id: string; fill?: number }) {
  const stetho = useMemo<V3[][]>(() => [[[0, 0.08, 0], [0.1, 0.35, 0.05], [0, 0.6, 0]], [[0, 0.6, 0], [-0.16, 0.72, 0], [-0.17, 0.95, 0], [-0.07, 1.1, 0]], [[0, 0.6, 0], [0.16, 0.72, 0], [0.17, 0.95, 0], [0.07, 1.1, 0]]], [])
  switch (id) {
    case 'scalpel': return <group rotation={[0, 0, -0.12]}><Blade pts={[[0, 0], [0.05, 0.1], [0.055, 0.26], [0.005, 0.3], [-0.022, 0.22]]} depth={0.006}><Steel /></Blade><Blade pts={[[-0.012, 0.24], [0.04, 0.24], [0.05, 0.42], [0.045, 1.1], [0.02, 1.16], [-0.01, 1.1], [-0.018, 0.42]]} depth={0.026}><Steel dark /></Blade>{[0.45, 0.49, 0.53, 0.57, 0.61].map((y) => <Box key={y} p={[0.015, y, 0]} s={[0.066, 0.012, 0.05]}><Steel /></Box>)}</group>
    case 'scissors': return <Crossed jaw={0.45} spread={0.13} blade />
    case 'hemostat': return <Crossed jaw={0.34} spread={0.035} blade={false} />
    case 'forceps': return <group>{[1, -1].map((s) => <group key={s}><Tube pts={[[s * 0.008, 0, 0], [s * 0.05, 0.3, 0], [s * 0.075, 0.6, 0], [s * 0.04, 0.95, 0], [0, 1.1, 0]]} r={0.018} color='#d5dde3' rough={0.22} />{[0.5, 0.54, 0.58, 0.62].map((y) => <Box key={y} p={[s * 0.082, y, 0]} s={[0.022, 0.012, 0.05]}><Steel dark /></Box>)}</group>)}</group>
    case 'retractor': return <group>{[-0.07, 0, 0.07].map((x) => <Tube key={x} pts={[[x, 0.02, 0.16], [x, 0, 0.06], [x, 0.06, 0], [x * 0.7, 0.3, 0], [0, 0.42, 0]]} r={0.015} color='#d5dde3' rough={0.22} />)}<Cyl y={0.4} h={0.45} r={0.026}><Steel /></Cyl><mesh position={[0, 0.95, 0]}><torusGeometry args={[0.1, 0.022, 12, 36]} /><Steel /></mesh></group>
    case 'suture-needle': return <group><Tube pts={needle} r={0.011} color='#d5dde3' rough={0.18} /><Tube pts={[[0, 0.4, 0], [-0.1, 0.5, 0.02], [0.06, 0.64, 0], [-0.05, 0.8, 0.03], [0.05, 1, 0]]} r={0.006} color='#2657b8' /></group>
    case 'syringe': return <Syringe fill={fill ?? 0} />
    case 'contrast': return <Syringe fill={fill ?? 0.9} liquid='#bfe7f5' />
    case 'dropper': return <group><Lathe pts={[[0.004, 0], [0.014, 0.05], [0.02, 0.2], [0.045, 0.28], [0.045, 0.68]]}><Glass o={0.4} /></Lathe><Cyl y={0.24} h={0.24} r={0.034}><meshStandardMaterial color='#5cc3e0' transparent opacity={0.75} /></Cyl><Cyl y={0.66} h={0.07} r={0.055}><Plastic c='#1f2a30' /></Cyl><Lathe pts={[[0.05, 0.72], [0.075, 0.8], [0.08, 0.92], [0.05, 1.03], [0, 1.06]]}><Plastic c='#c4453c' r={0.6} /></Lathe></group>
    case 'stethoscope': return <group><Cyl y={0} h={0.035} r={0.12}><Steel /></Cyl><Cyl y={0.035} h={0.045} r={0.1} r2={0.05}><Steel dark /></Cyl>{stetho.map((p, i) => <Tube key={i} pts={p} r={i ? 0.017 : 0.024} color={i ? '#c4ccd2' : '#1c4f63'} />)}{[-0.07, 0.07].map((x) => <mesh key={x} position={[x, 1.11, 0]}><sphereGeometry args={[0.03, 16, 12]} /><Plastic c='#15242b' /></mesh>)}</group>
    case 'endoscope': return <group><mesh><sphereGeometry args={[0.034, 18, 14]} /><meshStandardMaterial color='#fff6cf' emissive='#ffefad' emissiveIntensity={1.6} /></mesh><Tube pts={[[0, 0, 0], [0.02, 0.2, 0], [-0.08, 0.4, 0.02], [0.05, 0.62, 0], [0, 0.8, 0]]} r={0.032} color='#1a242a' /><Cyl y={0.78} h={0.3} r={0.055} r2={0.07}><Plastic c='#27343c' /></Cyl>{[0.1, 0.14].map((x, i) => <mesh key={x} position={[x, 0.95, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1 - i * 0.03, 0.1 - i * 0.03, 0.025, 10]} /><Plastic c='#55666f' /></mesh>)}<Cyl y={1.08} h={0.07} r={0.045}><Plastic c='#101619' /></Cyl></group>
    case 'defibrillator': return <Defibrillator />
    case 'suction': return <group><Tube pts={[[0, 0, 0], [0, 0.2, 0], [0.02, 0.45, 0], [0.12, 0.66, 0]]} r={0.022} color='#d5dde3' rough={0.2} /><Tube pts={[[0.12, 0.66, 0], [0.17, 0.78, 0], [0.2, 0.92, 0]]} r={0.045} color='#aeb9c1' rough={0.3} /><Tube pts={[[0.2, 0.92, 0], [0.24, 1.05, 0], [0.12, 1.16, 0.05], [0.3, 1.24, 0.05]]} r={0.034} color='#c8e4ea' opacity={0.6} /></group>
    case 'drill': return <group><Tube pts={[[0, 0, 0], [0, 0.3, 0]]} r={0.016} color='#c4ccd2' rough={0.2} />{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, 0.02 + i * 0.03, 0]} rotation={[0.4, i * 0.8, 0]}><torusGeometry args={[0.017, 0.005, 6, 18]} /><Steel dark /></mesh>)}<Cyl y={0.3} h={0.09} r={0.035} r2={0.06}><Steel /></Cyl><Cyl y={0.39} h={0.46} r={0.09} r2={0.1}><Plastic c='#dfe7ea' /></Cyl><Box p={[0.17, 0.66, 0]} s={[0.32, 0.1, 0.09]} rot={[0, 0, -0.18]}><Plastic c='#23323a' /></Box><Box p={[0.105, 0.55, 0]} s={[0.03, 0.09, 0.04]}><Plastic c='#d8473d' /></Box></group>
    case 'microscope': return <Microscope />
    case 'petri-dish': return <group><Lathe pts={[[0, 0], [0.4, 0], [0.4, 0.09]]}><Glass o={0.35} /></Lathe><Cyl y={0.008} h={0.045} r={0.39}><meshStandardMaterial color='#e8c98a' transparent opacity={0.85} roughness={0.25} /></Cyl>{[[0.1, 0.1, 0.05], [-0.15, 0.05, 0.035], [0.02, -0.2, 0.045], [0.24, -0.08, 0.03], [-0.2, -0.16, 0.028]].map(([x, z, r], i) => <mesh key={i} position={[x, 0.055, z]} scale={[1, 0.35, 1]}><sphereGeometry args={[r, 18, 12]} /><Plastic c='#f7f1da' /></mesh>)}<group position={[0.2, 0.11, -0.05]} rotation={[0, 0, 0.12]}><Lathe pts={[[0, 0.03], [0.42, 0.03], [0.42, -0.04]]}><Glass o={0.22} /></Lathe></group></group>
    case 'test-tube': return <Tubes fill={fill ?? 0.5} color={fill === undefined ? '#4aa3c7' : '#7a0f1c'} />
    case 'specimen-container': return <group><Lathe pts={[[0, 0], [0.2, 0], [0.23, 0.46]]}><Glass o={0.35} /></Lathe><Cyl y={0.01} h={0.3} r={0.195} r2={0.21}><meshStandardMaterial color='#cfe6d8' transparent opacity={0.6} /></Cyl><mesh position={[0, 0.14, 0]} scale={[1.2, 0.8, 1]}><icosahedronGeometry args={[0.07, 2]} /><Plastic c='#a53f3f' /></mesh><Cyl y={0.45} h={0.09} r={0.25}><Plastic c='#e0a02c' /></Cyl><Cyl y={0.13} h={0.18} r={0.217} r2={0.225}><meshStandardMaterial color='#ffffff' transparent opacity={0.9} /></Cyl></group>
    case 'antiseptic': return <group><mesh position={[0, 0.07, 0]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.13, 24, 18]} /><meshStandardMaterial color='#b9742c' roughness={0.95} /></mesh><Tube pts={[[0, 0.1, 0], [0.02, 0.5, 0], [0.05, 0.95, 0]]} r={0.022} color='#d5dde3' rough={0.22} /></group>
    case 'tourniquet': return <group position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}><mesh scale={[1, 1, 3.4]}><torusGeometry args={[0.24, 0.022, 12, 48]} /><Plastic c='#2f6fb5' r={0.7} /></mesh><Box p={[0.27, 0, 0]} s={[0.09, 0.16, 0.18]}><Plastic c='#e9eef0' /></Box></group>
    case 'guidewire': return <group><Tube pts={[[0, 0, 0], [0.02, 0.1, 0], [0, 0.35, 0], [0.1, 0.6, 0], [0, 0.85, 0], [0.12, 1.1, 0]]} r={0.01} color='#d5dde3' rough={0.2} /><Tube pts={[[0, 0.35, 0], [0.1, 0.6, 0], [0, 0.85, 0], [0.12, 1.1, 0]]} r={0.024} color='#2f6fb5' /></group>
    case 'balloon-stent': return <group><Cyl y={0.03} h={0.26} r={0.045}><meshStandardMaterial color='#9fd4e8' transparent opacity={0.7} /></Cyl>{Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[0, 0.05 + i * 0.036, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.052, 0.006, 6, 24]} /><Steel /></mesh>)}<Tube pts={[[0, 0, 0], [0, 0.4, 0], [0.08, 0.7, 0], [0, 1.1, 0]]} r={0.016} color='#2f6fb5' /></group>
    case 'dressing': return <group position={[0, 0.02, 0]}><Box p={[0, 0, 0]} s={[0.62, 0.02, 0.34]}><Plastic c='#f1e2cf' r={0.95} /></Box><Box p={[0, 0.015, 0]} s={[0.3, 0.02, 0.24]}><Plastic c='#ffffff' r={1} /></Box></group>
    case 'bipolar-cautery': return <group>{[1, -1].map((s) => <group key={s}><Tube pts={[[s * 0.012, 0, 0], [s * 0.035, 0.12, 0]]} r={0.011} color='#e3e9ed' rough={0.15} /><Tube pts={[[s * 0.035, 0.12, 0], [s * 0.075, 0.45, 0], [s * 0.06, 0.8, 0], [0, 0.98, 0]]} r={0.022} color='#2563a8' rough={0.5} /></group>)}<Cyl y={0.96} h={0.12} r={0.04}><Plastic c='#1f2a30' /></Cyl><Tube pts={[[0, 1.08, 0], [0.08, 1.18, 0], [0.24, 1.12, 0.05], [0.34, 1.22, 0]]} r={0.018} color='#1f2a30' /></group>
    case 'ecg-monitor': return <group><Box p={[0, 0.52, 0]} s={[0.9, 0.66, 0.16]}><Plastic c='#e6ecef' /></Box><Box p={[-0.08, 0.56, 0.084]} s={[0.64, 0.46, 0.01]}><Plastic c='#0c1b22' r={0.2} /></Box><Tube pts={[[-0.38, 0.55, 0.094], [-0.26, 0.55, 0.094], [-0.23, 0.59, 0.094], [-0.2, 0.55, 0.094], [-0.15, 0.55, 0.094], [-0.13, 0.52, 0.094], [-0.1, 0.74, 0.094], [-0.07, 0.47, 0.094], [-0.04, 0.55, 0.094], [0.02, 0.55, 0.094], [0.06, 0.61, 0.094], [0.1, 0.55, 0.094], [0.22, 0.55, 0.094]]} r={0.007} color='#34d9b4' emissive='#34d9b4' segments={160} />{[0.72, 0.58, 0.44].map((y, i) => <Box key={y} p={[0.35, y, 0.085]} s={[0.09, 0.07, 0.02]}><Plastic c={i ? '#8ea0ab' : '#0d9488'} /></Box>)}<Box p={[0, 0.16, 0]} s={[0.4, 0.06, 0.26]}><Plastic c='#c3ced4' /></Box>{[-0.25, 0, 0.25].map((x, i) => <group key={x}><Tube pts={[[x * 0.6, 0.2, 0.06], [x, 0.1, 0.2], [x * 1.2, 0.015, 0.3]]} r={0.011} color={['#d9473f', '#e9bb2f', '#3f9b57'][i]} /><mesh position={[x * 1.2, 0.012, 0.31]}><cylinderGeometry args={[0.055, 0.055, 0.015, 24]} /><Plastic c='#ffffff' /></mesh></group>)}</group>
    case 'thermometer': return <group><Lathe pts={[[0, 0], [0.02, 0.02], [0.024, 0.12], [0.03, 0.14]]}><Steel /></Lathe><Lathe pts={[[0.03, 0.13], [0.045, 0.4], [0.075, 0.55], [0.075, 0.95], [0.05, 1.03], [0, 1.05]]}><Plastic c='#eef3f5' /></Lathe><Box p={[0, 0.72, 0.066]} s={[0.085, 0.22, 0.03]}><Plastic c='#b9d3c3' r={0.2} /></Box>{[0.67, 0.72, 0.77].map((y) => <Box key={y} p={[0, y, 0.083]} s={[0.04, 0.022, 0.003]}><Plastic c='#24343b' /></Box>)}<Box p={[0, 0.92, 0.066]} s={[0.05, 0.05, 0.03]}><Plastic c='#0d9488' /></Box></group>
    case 'centrifuge': return <group><Box p={[0, 0.2, 0]} s={[0.95, 0.4, 0.8]}><Plastic c='#e4eaed' /></Box><Cyl y={0.4} h={0.1} r={0.36} r2={0.37}><Plastic c='#c3ced4' /></Cyl><Cyl y={0.44} h={0.075} r={0.3}><Plastic c='#23323a' /></Cyl>{Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2; return <mesh key={i} position={[Math.cos(t) * 0.2, 0.53, Math.sin(t) * 0.2]} rotation={[Math.sin(t) * 0.5, 0, -Math.cos(t) * 0.5]}><cylinderGeometry args={[0.042, 0.042, 0.09, 20]} /><Plastic c={i % 2 ? '#a31220' : '#d9b85c'} /></mesh> })}<group position={[0, 0.5, -0.36]} rotation={[-1.05, 0, 0]}><mesh position={[0, 0, 0.36]}><cylinderGeometry args={[0.38, 0.38, 0.04, 40]} /><Glass o={0.4} /></mesh></group><Box p={[0, 0.2, 0.405]} s={[0.4, 0.13, 0.01]}><Plastic c='#17262d' r={0.2} /></Box>{[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.2, 0.41]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 24]} /><Plastic c='#0d9488' /></mesh>)}</group>
    case 'pipette': return <group><Lathe pts={[[0.006, 0], [0.014, 0.08], [0.036, 0.26]]}><Glass o={0.6} c='#cfe6f0' /></Lathe><Lathe pts={[[0.03, 0.22], [0.034, 0.45], [0.06, 0.55], [0.075, 0.7], [0.07, 1.0], [0.05, 1.04]]}><Plastic c='#e9eef0' /></Lathe><Box p={[0, 0.82, 0.066]} s={[0.05, 0.13, 0.03]}><Plastic c='#17262d' /></Box><Box p={[0.075, 0.93, 0]} s={[0.1, 0.035, 0.05]}><Plastic c='#c3ced4' /></Box><Cyl y={1.03} h={0.1} r={0.022}><Steel /></Cyl><Cyl y={1.12} h={0.04} r={0.05}><Plastic c='#0d9488' /></Cyl><Tube pts={[[-0.05, 0.98, 0], [-0.1, 0.8, 0], [-0.07, 0.6, 0]]} r={0.016} color='#c3ced4' /></group>
    case 'beaker': return <group><Lathe pts={[[0, 0], [0.24, 0], [0.26, 0.03], [0.26, 0.6], [0.29, 0.63]]}><Glass o={0.34} /></Lathe><Cyl y={0.015} h={0.36} r={0.25}><meshPhysicalMaterial color='#f0b75a' transparent opacity={0.65} roughness={0.08} /></Cyl>{[0.15, 0.25, 0.35, 0.45].map((y, i) => <Box key={y} p={[0, y, 0.262]} s={[i % 2 ? 0.12 : 0.07, 0.008, 0.002]}><Plastic c='#ffffff' /></Box>)}</group>
    case 'slide': return <group rotation={[0, 0, 0.12]}><Box p={[0, 0.5, 0]} s={[0.36, 1, 0.018]}><Glass c='#cfeaf2' o={0.55} /></Box><Box p={[0, 0.88, 0]} s={[0.362, 0.24, 0.02]}><Plastic c='#f8fafa' r={0.9} /></Box><mesh position={[0, 0.42, 0.011]} scale={[1, 1.8, 1]}><circleGeometry args={[0.11, 32]} /><meshStandardMaterial color='#c4485a' transparent opacity={0.6} side={THREE.DoubleSide} /></mesh></group>
    case 'coverslip': return <group rotation={[0.2, 0.4, 0.15]}><Box p={[0, 0.35, 0]} s={[0.55, 0.55, 0.006]}><Glass c='#cfeaf2' o={0.5} /></Box><mesh position={[0, 0.35, 0]}><boxGeometry args={[0.56, 0.56, 0.002]} /><meshBasicMaterial color='#7fb4c6' wireframe /></mesh></group>
    // Gastric experiment materials: containers that pour from the top.
    case 'eno': return <group><Box p={[0, 0.3, 0]} s={[0.4, 0.55, 0.05]}><Plastic c='#1f6fd0' r={0.35} /></Box><Box p={[0, 0.35, 0.028]} s={[0.3, 0.18, 0.004]}><Plastic c='#ffffff' /></Box><Box p={[0, 0.33, 0.032]} s={[0.22, 0.06, 0.004]}><Plastic c='#e0392f' /></Box><Box p={[0, 0.585, 0]} s={[0.4, 0.03, 0.02]}><Plastic c='#dfe7ea' /></Box></group>
    case 'antacid': return <group><Cyl y={0} h={0.5} r={0.16}><Plastic c='#f0a7bd' r={0.3} /></Cyl><Cyl y={0.5} h={0.09} r={0.16} r2={0.075}><Plastic c='#f0a7bd' r={0.3} /></Cyl><Cyl y={0.59} h={0.11} r={0.085}><Plastic c='#ffffff' /></Cyl><Cyl y={0.13} h={0.24} r={0.163}><Plastic c='#ffffff' /></Cyl></group>
    case 'magnesium': return <group><Cyl y={0} h={0.56} r={0.15}><Glass o={0.35} c='#cfe0f5' /></Cyl><Cyl y={0.02} h={0.4} r={0.14}><Plastic c='#ffffff' r={0.35} /></Cyl><Cyl y={0.56} h={0.07} r={0.15} r2={0.08}><Glass o={0.4} c='#cfe0f5' /></Cyl><Cyl y={0.63} h={0.1} r={0.09}><Plastic c='#2f6fb5' /></Cyl><Cyl y={0.12} h={0.2} r={0.153}><Plastic c='#dbe9f8' /></Cyl></group>
    case 'trigger': return <group><Lathe pts={[[0, 0.02], [0.05, 0.08], [0.09, 0.22], [0.1, 0.36], [0.085, 0.5], [0.05, 0.56], [0, 0.57]]}><meshPhysicalMaterial color='#d3271f' roughness={0.2} clearcoat={0.9} /></Lathe><Tube pts={[[0, 0.56, 0], [0.02, 0.66, 0], [0.09, 0.74, 0]]} r={0.022} color='#3f7d3a' /><mesh position={[0, 0.565, 0]} scale={[1, 0.35, 1]}><sphereGeometry args={[0.062, 18, 12]} /><Plastic c='#3f7d3a' /></mesh></group>
    case 'ppi': return <group rotation={[0, 0, 0.35]}><mesh position={[0, 0.2, 0]}><sphereGeometry args={[0.1, 26, 18, 0, 6.3, 1.57, 1.57]} /><meshPhysicalMaterial color='#7c5cc4' roughness={0.2} clearcoat={0.9} /></mesh><Cyl y={0.2} h={0.14} r={0.1}><meshPhysicalMaterial color='#7c5cc4' roughness={0.2} clearcoat={0.9} /></Cyl><Cyl y={0.33} h={0.14} r={0.104}><meshPhysicalMaterial color='#f4f0fb' roughness={0.2} clearcoat={0.9} /></Cyl><mesh position={[0, 0.47, 0]}><sphereGeometry args={[0.104, 26, 18, 0, 6.3, 0, 1.57]} /><meshPhysicalMaterial color='#f4f0fb' roughness={0.2} clearcoat={0.9} /></mesh></group>
    case 'milk': return <group><Cyl y={0} h={0.56} r={0.15} r2={0.17}><Glass o={0.3} /></Cyl><Cyl y={0.02} h={0.44} r={0.142} r2={0.158}><Plastic c='#fbf8ee' r={0.3} /></Cyl></group>
    case 'water': return <group><Cyl y={0} h={0.56} r={0.15} r2={0.17}><Glass o={0.3} /></Cyl><Cyl y={0.02} h={0.44} r={0.142} r2={0.158}><meshPhysicalMaterial color='#8fd3ee' transparent opacity={0.6} roughness={0.05} /></Cyl></group>
    default: return null
  }
}
