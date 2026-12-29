import type { View } from './types'

const VIEWS: View[] = ['home', 'levels', 'body', 'organs', 'diseases', 'library', 'blood', 'infections', 'microscope', 'staining', 'experiments', 'operations', 'instruments', 'saved']
export type BiologySearch = { view?: View; id?: string; disease?: string }
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
/** Address of a page in either laboratory: ?view=<section>&id=<item>&disease=<id> */
export const biologySearch = (s: Record<string, unknown>): BiologySearch => ({ view: VIEWS.find((v) => v === s.view), id: text(s.id), disease: text(s.disease) })
