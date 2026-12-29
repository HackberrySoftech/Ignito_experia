import type { LabModule } from '../experiments/run'
import { Appendectomy } from './Appendectomy'
import { Blood } from './Blood'
import { Brain } from './Brain'
import { Stent } from './Stent'
import { Wound } from './Wound'

export const OPERATION_MODULES: Record<string, LabModule> = { appendectomy: Appendectomy, 'brain-surgery': Brain, 'coronary-stent': Stent, 'blood-sample': Blood, 'wound-suturing': Wound }
