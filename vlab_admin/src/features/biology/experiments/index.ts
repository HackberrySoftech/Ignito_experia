/** Turns a published experiment into a running module. The simulation type comes from the database, its engine from the shared code. */
import { EXAMINATIONS } from '@biology/data/operations.js'
import type { ExperimentRecord } from '../content'
import { microscopeModule } from '../microscope/Microscope'
import { OPERATION_MODULES } from '../operations'
import { examinationModule, isExamination } from '../operations/Examination'
import { Cell } from './Cell'
import { Circulation } from './Circulation'
import { astModule, cultureModule, growthModule } from './Culture'
import { biochemicalModule, caseModule, differentialModule, elisaModule, immunologyModule, pathologyModule, sequenceModule } from './Diagnostics'
import { exploreModule } from './Explore'
import { Gastric } from './Gastric'
import { Heart } from './Heart'
import { Kidney } from './Kidney'
import { Lungs } from './Lungs'
import { dogmaModule, extractionModule, gelModule, lacModule, pcrModule, transferModule } from './Molecular'
import { Nervous } from './Nervous'
import type { LabModule } from './run'
import { stainingModule } from './Staining'

const PHYSIOLOGY: Record<string, LabModule> = { 'gastric-acidity': Gastric, 'heart-function': Heart, respiration: Lungs, 'blood-circulation': Circulation, 'kidney-filtration': Kidney, 'cell-study': Cell, 'nervous-system': Nervous }
/** Activities that need no published content. */
export const BUNDLED: Record<string, LabModule> = { ...PHYSIOLOGY, ...OPERATION_MODULES, ...Object.fromEntries(Object.keys(EXAMINATIONS).map((id) => [id, examinationModule(id)])) }
const TYPES: Record<string, (c: any) => LabModule | undefined> = {
  microscopy: microscopeModule, explore3d: exploreModule, staining: (c) => stainingModule(c.method), differential: differentialModule, growth: growthModule, culture: cultureModule, biochemical: biochemicalModule, sequence: sequenceModule, pcr: pcrModule, 'dna-extraction': extractionModule, gel: gelModule,
  'central-dogma': dogmaModule, transfer: transferModule, 'gene-expression': lacModule, ast: astModule, elisa: elisaModule, immunology: immunologyModule, case: caseModule, pathology: pathologyModule, module: (c) => PHYSIOLOGY[c.module], operation: (c) => OPERATION_MODULES[c.module], examination: (c) => (isExamination(c.module) ? examinationModule(c.module) : undefined),
}
const made = new Map<string, LabModule | null>()
export function moduleFor(e: ExperimentRecord): LabModule | null {
  const config = e.simulation?.configuration ?? {}, type = e.simulation?.template ?? e.simulationType, key = `${e.slug}|${type}|${JSON.stringify(config)}`
  if (!made.has(key)) { let m: LabModule | null = null; try { m = TYPES[type]?.(config) ?? null } catch (error) { console.error(`Experiment ${e.slug} has a configuration that cannot be used.`, error) } made.set(key, m) }
  return made.get(key)!
}
