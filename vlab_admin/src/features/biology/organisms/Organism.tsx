/** One organism or cell in 3D: the uploaded GLB when an owner has added one, otherwise its own illustrative model. */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { fileUrl, type OrganismCard } from '../content'
import { Callouts, createModel, Mat, ModelContext, Part, type ModelView } from '../scene/model'
import { useSection } from '../scene/section'
import type { V3 } from '../types'
import { Bacterium, type BacteriumModel } from './Bacterium'
import { Blood, type BloodModel } from './Blood'
import { Cells } from './Cells'
import { Fungus, type FungusModel } from './Fungus'
import { Parasite } from './Parasite'
import { Virus, type VirusModel } from './Virus'

/** A model description from the database. Unknown builders show nothing, never another organism. */
export function Procedural({ model }: { model: { builder?: string; kind?: string } | null }) {
  switch (model?.builder) {
    case 'bacterium': return <Bacterium model={model as unknown as BacteriumModel} />
    case 'virus': return <Virus model={model as unknown as VirusModel} />
    case 'fungus': return <Fungus model={model as unknown as FungusModel} />
    case 'parasite': return <Parasite kind={model.kind!} />
    case 'blood': return <Blood model={model as unknown as BloodModel} />
    case 'cell': return <Cells kind={model.kind!} />
    default: return null
  }
}
/** Uploaded file, scaled to the common size. Its mesh names join it to the structures. */
export function GlbModel({ url }: { url: string }) {
  const { scene } = useGLTF(url, false, true) as unknown as { scene: THREE.Group }
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true)
    const list: { mesh: THREE.Mesh; at: V3; name: string }[] = [], box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = 2 / Math.max(size.x, size.y, size.z)
    scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) list.push({ mesh: m, name: m.name, at: new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).toArray() as V3 }) })
    return { list, k, c }
  }, [scene])
  return <group scale={parts.k}><group position={parts.c.clone().negate()}>{parts.list.map((p) => <Part key={p.mesh.uuid} id={p.name} at={p.at}><mesh geometry={p.mesh.geometry} matrix={p.mesh.matrixWorld} matrixAutoUpdate={false}><GlbMat source={p.mesh.material as THREE.MeshStandardMaterial} /></mesh></Part>)}</group></group>
}
function GlbMat({ source: s }: { source: THREE.MeshStandardMaterial }) {
  if (!s.map) return <Mat color={`#${s.color?.getHexString() ?? 'cccccc'}`} rough={s.roughness} shell />
  return <primitive object={s} attach='material' />
}

export type OrganismView = ModelView
export function OrganismModel({ organism, view, selected, hidden, labels, names, onPick, spin, offset = [0, 0, 0], scale = 1 }: {
  organism: Pick<OrganismCard, 'slug' | 'fileUrl' | 'metadata'>; view: ModelView; selected: string | null; hidden?: string[]; labels?: boolean; names?: Record<string, string>; onPick?: (id: string) => void; spin?: boolean; offset?: V3; scale?: number
}) {
  const plane = useSection(offset, [scale, scale, scale]), anchors = useMemo(() => new Map<string, THREE.Object3D>(), [organism.slug]), g = useRef<THREE.Group>(null)
  const state = useMemo(() => createModel({ view, clip: view === 'section' ? plane : null, selected, hidden: hidden ?? [], onPick, anchors }), [view, plane, selected, hidden, onPick, anchors])
  useFrame((_, dt) => { if (g.current && spin) g.current.rotation.y += dt * 0.6 })
  useEffect(() => { if (!spin && g.current) g.current.rotation.y = Math.atan2(Math.sin(g.current.rotation.y), Math.cos(g.current.rotation.y)) }, [spin])
  return (
    <ModelContext.Provider value={state}>
      <group position={offset} scale={scale}><group ref={g}>{organism.fileUrl ? <GlbModel url={fileUrl(organism.fileUrl)} /> : <Procedural model={organism.metadata as { builder?: string }} />}</group></group>
      {names && labels && <Callouts names={names} selected={selected} onPick={onPick} anchors={anchors} always />}
    </ModelContext.Provider>
  )
}
