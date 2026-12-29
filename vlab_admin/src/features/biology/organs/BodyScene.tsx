/** The full-body model: layers, transparency, exploded view, section cut and organ selection. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { useModel } from '../scene/assets'
import { Tag } from '../scene/parts'
import { useSection } from '../scene/section'
import { Pedestal } from '../scene/Stage'
import { createUniforms, tissueMaterial } from '../scene/tissue'
import { useBio } from '../store'
import type { V3 } from '../types'
import { REGIONS } from './body'

const SCALE = 1.09
const identity = new THREE.Matrix4()

/** Skin drawn as a thin shell: clear when seen face on, visible at the outline. */
export function skinMaterial(clip: THREE.Plane[] | null, strength = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide, clipping: true, clippingPlanes: clip, uniforms: { k: { value: strength }, c: { value: new THREE.Color('#f0bfa4') } },
    vertexShader: `#include <clipping_planes_pars_vertex>
      varying vec3 n; varying vec3 v; void main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-mvPosition.xyz);
      #include <clipping_planes_vertex>
      gl_Position = projectionMatrix*mvPosition; }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      uniform float k; uniform vec3 c; varying vec3 n; varying vec3 v; void main(){
      #include <clipping_planes_fragment>
      float f = pow(1.-abs(dot(normalize(n),normalize(v))),1.7); gl_FragColor = vec4(c*(.75+.5*f), (.1+.8*f)*k); }`,
  })
}
const solidSkin = (clip: THREE.Plane[] | null) => new THREE.MeshPhysicalMaterial({ color: '#d8a286', roughness: 0.6, sheen: 0.3, clippingPlanes: clip, side: clip ? THREE.DoubleSide : THREE.FrontSide })

function meshOf(scene: THREE.Group, name: string) { scene.updateMatrixWorld(true); return scene.getObjectByName(name) as THREE.Mesh | undefined }

/** Quiet body outline used to show where something lies. `highlight` is in body metres. */
export function BodyShell({ highlight, children, bones = true, strength = 0.8 }: { highlight?: V3; children?: React.ReactNode; bones?: boolean; strength?: number }) {
  const { scene } = useModel('body/male.glb')
  const skin = meshOf(scene, 'Region_skin')!, ref = meshOf(scene, 'Reference_Anatomy')!
  const mat = useMemo(() => skinMaterial(null, strength), [strength]), glow = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => glow.current?.scale.setScalar(1 + 0.12 * Math.sin(clock.elapsedTime * 3)))
  return (
    <group scale={SCALE}>
      {children}
      <mesh geometry={skin.geometry} material={mat} matrix={skin.matrixWorld} matrixAutoUpdate={false} renderOrder={5} raycast={() => null} />
      {bones && <mesh geometry={ref.geometry} matrix={ref.matrixWorld} matrixAutoUpdate={false} raycast={() => null}><meshStandardMaterial color='#e4dcc8' transparent opacity={0.3} roughness={0.7} depthWrite={false} /></mesh>}
      {highlight && <mesh ref={glow} position={highlight}><sphereGeometry args={[0.07, 28, 20]} /><meshBasicMaterial color='#fbbf24' transparent opacity={0.45} depthWrite={false} /></mesh>}
    </group>
  )
}

export function BodyScene({ sex, selected, onSelect }: { sex: 'male' | 'female'; selected: string | null; onSelect: (id: string) => void }) {
  const { scene } = useModel(`body/${sex}.glb`)
  const { hidden, explode, xray, labels, section, look } = useBio()
  const clip = useSection([0, 0, 0], [0.28, 0.95, 0.16])
  const [hover, setHover] = useState<string | null>(null)
  const items = useMemo(() => {
    scene.updateMatrixWorld(true)
    return REGIONS.map((r) => { const m = scene.getObjectByName(`Region_${r.id}`) as THREE.Mesh | undefined; return m ? { r, m, c: new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()) } : null }).filter((x) => x !== null)
  }, [scene])
  const uniforms = useMemo(() => Object.fromEntries(REGIONS.map((r) => [r.id, createUniforms()])), [])
  const mats = useMemo(() => Object.fromEntries(items.map(({ r, m }) => {
    const base = (m.material as THREE.MeshStandardMaterial).clone()
    base.color.set(r.color); base.roughness = 0.45; base.transparent = false; base.opacity = 1
    const out = tissueMaterial(base, uniforms[r.id], { toOrgan: m.matrixWorld, altered: false, clip, opacity: 1 })
    base.dispose()
    return [r.id, out]
  })), [items, clip, uniforms])
  useEffect(() => () => { Object.values(mats).forEach((m) => m.dispose()) }, [mats])
  const skin = meshOf(scene, 'Region_skin'), bones = meshOf(scene, 'Reference_Anatomy')
  const skinMat = useMemo(() => (xray ? skinMaterial(clip) : solidSkin(clip)), [xray, clip])
  const boneMat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ color: '#e4dcc8', roughness: 0.65 }); const t = tissueMaterial(m, createUniforms(), { toOrgan: identity, altered: false, clip, opacity: 1 }); m.dispose(); return t }, [clip])
  useEffect(() => () => skinMat.dispose(), [skinMat])
  useEffect(() => () => boneMat.dispose(), [boneMat])
  const groups = useRef<Record<string, THREE.Group | null>>({}), v = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 6)
    for (const { r } of items) {
      groups.current[r.id]?.position.lerp(v.set(...r.away).multiplyScalar(explode * 1.25), k)
      const m = mats[r.id]
      const on = r.id === selected ? 0.2 : r.id === hover ? 0.1 : 0
      m.emissive.set('#2dd4bf'); m.emissiveIntensity += (on - m.emissiveIntensity) * k
    }
  })
  // Showing one organ alone brings the camera to it.
  const alone = items.filter(({ r }) => !hidden.includes(r.id)), only = alone.length === 1 && hidden.includes('skin') ? alone[0] : null
  useEffect(() => { if (only) look({ focus: only.c.clone().multiplyScalar(SCALE).toArray() as V3, zoom: 0.4 }) }, [only?.r.id])
  const showSkin = !hidden.includes('skin') && explode < 0.05
  return (
    <group>
      <group scale={SCALE}>
        {items.map(({ r, m, c }) => !hidden.includes(r.id) && (
          <group key={r.id} ref={(g) => { groups.current[r.id] = g }}>
            <mesh geometry={m.geometry} material={mats[r.id]} matrix={m.matrixWorld} matrixAutoUpdate={false}
              onClick={(e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); onSelect(r.id) }}
              onPointerOver={(e) => { e.stopPropagation(); setHover(r.id); document.body.style.cursor = 'pointer' }} onPointerOut={() => { setHover((h) => (h === r.id ? null : h)); document.body.style.cursor = '' }} />
            {(labels && (r.id === selected || r.id === hover)) && <Tag at={[c.x + 0.02, c.y, c.z + 0.12]}>{r.name}</Tag>}
          </group>
        ))}
        {showSkin && skin && <mesh geometry={skin.geometry} material={skinMat} matrix={skin.matrixWorld} matrixAutoUpdate={false} renderOrder={5}
          onClick={xray || section.on ? undefined : (e: ThreeEvent<MouseEvent>) => { if (e.delta > 4) return; e.stopPropagation(); onSelect('skin') }} />}
        {!hidden.includes('skeleton') && bones && <mesh geometry={bones.geometry} material={boneMat} matrix={bones.matrixWorld} matrixAutoUpdate={false} raycast={() => null} />}
      </group>
      <Pedestal y={-1.02} r={0.62} />
    </group>
  )
}
