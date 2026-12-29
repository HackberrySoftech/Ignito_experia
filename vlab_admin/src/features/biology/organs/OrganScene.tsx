/** Interactive viewer for one organ, healthy, affected, or both side by side. */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import * as cardiac from '@biology/engines/cardiac.js'
import { findDisease } from '../diseases/catalogue'
import { partLabel, useOrgan } from '../scene/assets'
import { InsetModel, Micro } from '../scene/micro'
import { OrganModel, type Dynamics } from '../scene/OrganModel'
import { DiseaseProps, Marker, Tag } from '../scene/parts'
import { useSection } from '../scene/section'
import { Pedestal } from '../scene/Stage'
import { useBio } from '../store'
import type { Disease, Organ, Structure, V3 } from '../types'
import { BodyShell } from './BodyScene'

/** Resting movement of the heart and lungs. */
function useDynamics(organId: string, rhythm: string, motion: number) {
  const dyn = useRef<Dynamics>({ beat: 0, atria: 0, breath: 0 }), sim = useMemo(() => cardiac.create(), [rhythm])
  useFrame(({ clock }, dt) => {
    if (organId === 'heart') {
      cardiac.step(sim, { ...cardiac.defaults, rhythm }, Math.min(dt, 0.05))
      dyn.current.beat = sim.contraction * motion
      dyn.current.atria = rhythm === 'afib' ? 0.35 + 0.3 * Math.sin(clock.elapsedTime * 38) : sim.atrial
    } else if (organId === 'lungs') dyn.current.breath = (0.5 - 0.5 * Math.cos(clock.elapsedTime * 1.5)) * motion
  })
  return dyn
}

function PartMarkers({ organ, onPick }: { organ: Organ; onPick: (name: string) => void }) {
  const data = useOrgan(organ.source as { type: 'glb'; file: string }), active = useBio((s) => s.structure)
  if (organ.structures.length || data.parts.length < 2) return null
  return <>{data.parts.filter((p) => !p.context).map((p) => <Marker key={p.name} at={p.center.toArray() as V3} label={partLabel(p.name)} active={active === partLabel(p.name)} onClick={() => onPick(partLabel(p.name))} />)}</>
}

function Specimen({ organ, disease, severity, offset, scale, label, markers }: { organ: Organ; disease?: Disease; severity: number; offset: V3; scale: number; label?: string; markers: boolean }) {
  const { xray, hidden, explode, structure, labels, set, look, addLog } = useBio()
  const clip = useSection(offset, [scale, scale, scale])
  const motion = disease ? 1 + ((disease.fx.motion ?? 1) - 1) * severity : 1
  const dyn = useDynamics(organ.id, disease && severity > 0.1 ? disease.fx.rhythm ?? 'sinus' : 'sinus', motion)
  const pick = (name: string, at?: V3) => { set({ structure: name, tab: 'overview' }); if (at) look({ focus: at.map((v, i) => v * scale + offset[i]) as V3 }) }
  const onPick = (p: THREE.Vector3, part: string) => {
    // A click on the surface selects the nearest named structure.
    let best: Structure | null = null, near = 0.42
    for (const s of organ.structures) { if (!s.at) continue; const d = p.distanceTo(new THREE.Vector3(...s.at)); if (d < near) { near = d; best = s } }
    if (best) { pick(best.name); addLog(`Selected ${best.name} (${organ.name})`) }
    else if (part !== 'Organ') { pick(partLabel(part)); addLog(`Selected ${partLabel(part)} (${organ.name})`) }
  }
  const chosen = organ.structures.find((s) => s.name === structure)
  const src = organ.source
  return (
    <group position={offset} scale={scale}>
      {src.type === 'micro' && <Micro model={src.model} disease={disease?.id} severity={disease ? severity : 0} />}
      {(src.type === 'glb' || src.type === 'body') && <OrganModel source={src} fx={disease?.fx} severity={disease ? severity : 0} dynamics={dyn} hidden={hidden} explode={explode} opacity={xray ? 0.32 : 1} clip={clip} focus={chosen?.at && !explode ? { at: chosen.at, r: 0.22 } : null} onPick={onPick} />}
      {disease && <DiseaseProps list={disease.fx.props} severity={severity} fade={disease.id === 'parkinsons'} />}
      {markers && labels && !explode && organ.structures.map((s) => s.at && <Marker key={s.name} at={s.at} normal={s.normal} label={s.name} active={structure === s.name} onClick={() => pick(s.name, s.at)} />)}
      {markers && labels && src.type === 'glb' && <PartMarkers organ={organ} onPick={(n) => pick(n)} />}
      {disease && severity > 0.1 && <Marker at={disease.focus} label={`Affected: ${disease.affected[0]}`} tone='red' always={false} onClick={() => { look({ focus: disease.focus.map((v, i) => v * scale + offset[i]) as V3 }); set({ tab: 'disease' }); addLog(`Inspected affected area: ${disease.affected[0]}`) }} />}
      {label && <Tag at={[0, 1.28, 0]} className={disease ? '!bg-rose-700/90' : '!bg-emerald-700/90'}>{label}</Tag>}
    </group>
  )
}

export function OrganScene({ organ, diseaseId }: { organ: Organ; diseaseId?: string }) {
  const disease = findDisease(diseaseId), compare = useBio((s) => s.compare), severity = useBio((s) => s.severity)
  const addLog = useBio((s) => s.addLog)
  useEffect(() => { addLog(disease ? `Opened ${disease.name} on the ${organ.name.toLowerCase()} model` : `Opened ${organ.name}`) }, [organ.id, disease?.id])
  if (organ.source.type === 'missing') return <><BodyShell highlight={organ.source.region} /><Tag at={[organ.source.region[0] + 0.35, organ.source.region[1] * 1.09 + 0.05, 0.2]}>{organ.name}: location</Tag></>
  const both = disease && compare === 'both', sick = disease && compare !== 'normal', inset = disease?.fx.inset
  const lift = inset ? 0.34 : 0.05, k = both ? 0.98 : inset ? 0.95 : 1.12
  return (
    <group>
      {(!disease || both || !sick) && <Specimen organ={organ} severity={0} offset={both ? [-1.22, lift, 0] : [0, lift, 0]} scale={k} label={disease ? 'Healthy' : undefined} markers={!both} />}
      {sick && <Specimen organ={organ} disease={disease} severity={severity} offset={both ? [1.22, lift, 0] : [0, lift, 0]} scale={k} label={disease.name} markers={!both} />}
      {inset && (both || !sick) && <group position={[both ? -1.22 : 0, -1.12, 0.55]} scale={0.36}><InsetModel kind={inset} disease={disease.id} s={0} /></group>}
      {inset && sick && <group position={[both ? 1.22 : 0, -1.12, 0.55]} scale={0.36}><InsetModel kind={inset} disease={disease.id} s={severity} /></group>}
      {both ? <><group position={[-1.22, 0, 0]}><Pedestal y={inset ? -1.5 : -1.2} r={1.08} /></group><group position={[1.22, 0, 0]}><Pedestal y={inset ? -1.5 : -1.2} r={1.08} /></group></> : <Pedestal y={inset ? -1.5 : -1.25} r={1.35} />}
    </group>
  )
}
