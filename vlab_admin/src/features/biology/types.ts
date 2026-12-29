export type V3 = [number, number, number]
export type View = 'home' | 'levels' | 'body' | 'organs' | 'diseases' | 'library' | 'blood' | 'infections' | 'microscope' | 'staining' | 'experiments' | 'operations' | 'instruments' | 'saved'
export type SystemId = 'digestive' | 'cardiovascular' | 'nervous' | 'respiratory' | 'skeletal' | 'muscular' | 'urinary' | 'reproductive' | 'endocrine' | 'immune' | 'lymphatic' | 'integumentary'

/** Where an organ's 3D model comes from. */
export type ModelSource =
  /** A supplied GLB; `only` keeps the named nodes, `focus` highlights them. */
  | { type: 'glb'; file: string; only?: string[]; hide?: string[] }
  /** Parts of the merged reference anatomy inside body/male.glb, picked by `part` (see scene/bodyParts.ts). */
  | { type: 'body'; part: BodyPart }
  /** Microscopic structures for which no GLB was supplied, built in code. */
  | { type: 'micro'; model: MicroModel }
  /** Nothing supplied: the viewer shows the place in the body and the file name it is waiting for. */
  | { type: 'missing'; expects: string; region: V3 }

export type BodyPart = 'spine' | 'femur' | 'bladder' | 'airways' | 'skeleton' | 'arm'
export type MicroModel = 'artery' | 'vein' | 'blood-cells' | 'neuron' | 'spinal-cord' | 'alveolus' | 'cell' | 'muscle' | 'thyroid' | 'lymph-node'

export interface Structure { name: string; text: string; at?: V3; normal?: V3 }
export interface Organ {
  id: string
  name: string
  system: SystemId
  source: ModelSource
  summary: string
  fn: string
  facts: string[]
  structures: Structure[]
  /** Said plainly in the viewer when the model covers less than the name suggests. */
  note?: string
}

/** A coloured, textured patch of altered tissue drawn on the organ's own surface. */
export interface Lesion { at: V3; r: number; color: string; strength?: number; bulge?: number; noise?: number; pulse?: number }
export type Prop =
  | { kind: 'stones'; at: V3; spread: number; size: number; count: number; color: string }
  | { kind: 'mass'; at: V3; r: number; color: string }
  | { kind: 'infiltrate'; at: V3; r: number; color: string; count: number }
  | { kind: 'reflux' }
export type Inset = 'artery' | 'airway' | 'alveolus' | 'neuron' | 'valve'
export interface DiseaseFx {
  lesions?: Lesion[]
  tint?: { color: string; amount: number; mottle?: number }
  /** Whole-organ size change at full severity, for example -0.08. */
  swell?: number
  /** Surface nodularity. */
  bump?: number
  props?: Prop[]
  inset?: Inset
  /** Lets deep lesions show through the surface. */
  opacity?: number
  /** Only these GLB nodes are altered. */
  nodes?: string[]
  rhythm?: 'sinus' | 'afib' | 'tachycardia'
  /** Multiplies heartbeat or breathing movement at full severity. */
  motion?: number
}
export interface Disease {
  id: string
  name: string
  system: 'digestive' | 'heart' | 'nervous' | 'respiratory' | 'kidney'
  organ: string
  summary: string
  causes: string[]
  symptoms: string[]
  affected: string[]
  /** What the student sees change on the model. */
  visible: string
  /** A value that moves with severity: [label, normal, severe, unit, decimals]. */
  signs: [string, number, number, string, number?][]
  /** Structure the camera focuses on. */
  focus: V3
  fx: DiseaseFx
}
