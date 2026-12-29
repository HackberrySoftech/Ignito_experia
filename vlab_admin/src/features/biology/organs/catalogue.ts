/** Organ library. The entries come from the shared anatomy data; this file joins them to the supplied GLB files. */
import * as anatomy from '@biology/data/anatomy.js'
import type { Organ, SystemId } from '../types'
import manifest from './modelManifest.json'

export const SYSTEMS = anatomy.SYSTEMS as { id: SystemId; name: string; color: string }[]
// Copied, because a supplied file may replace the source of an entry below.
export const ORGANS = (anatomy.ORGANS as unknown as Organ[]).map((o) => ({ ...o }))

type ManifestModel = (typeof manifest.models)[number]
export const MODELS: ManifestModel[] = manifest.models
const files = new Set(MODELS.map((m) => m.file))
export const hasModel = (file: string) => files.has(file)

/** A supplied file always wins: once a missing model is added and the manifest rebuilt, it is used. */
for (const o of ORGANS) {
  if (o.source.type === 'missing' && hasModel(o.source.expects)) o.source = { type: 'glb', file: o.source.expects }
}
export const findOrgan = (id?: string) => ORGANS.find((o) => o.id === id)
export const systemOf = (id: SystemId) => SYSTEMS.find((s) => s.id === id)!

export const SOURCE_LABEL: Record<Organ['source']['type'], string> = { glb: 'Supplied 3D model', body: 'From the body model', micro: 'Built in code', missing: 'Model not supplied' }
/** Assets named in the lab for which no GLB exists in the repository. */
export const missingAssets = () => [
  ...ORGANS.filter((o) => o.source.type === 'missing').map((o) => ({ name: o.name, handling: 'Shown as a location in the body' })),
  ...ORGANS.filter((o) => o.source.type === 'micro').map((o) => ({ name: o.name, handling: 'Built in code' })),
  { name: 'Medical instruments (25)', handling: 'Built in code' },
  { name: 'Disease variants of organs', handling: 'Effects drawn on the healthy organ' },
]
