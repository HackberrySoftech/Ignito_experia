/** Regions of the full-body models and how the explorer draws and separates them. Offsets are in metres. */
import type { SystemId, V3 } from '../types'

export interface Region { id: string; name: string; system: SystemId; color: string; organ: string; away: V3 }
export const REGIONS: Region[] = [
  { id: 'brain', name: 'Brain', system: 'nervous', color: '#e3a9a0', organ: 'brain', away: [0, 0.14, -0.04] },
  { id: 'eyeball', name: 'Eyes', system: 'integumentary', color: '#f2efe8', organ: 'eyeball', away: [0, 0.03, 0.24] },
  { id: 'salivary-glands', name: 'Salivary glands', system: 'digestive', color: '#e7b06a', organ: 'mouth', away: [0.24, 0, 0.06] },
  { id: 'pharynx', name: 'Pharynx', system: 'digestive', color: '#c4625c', organ: 'pharynx', away: [-0.22, 0, 0.04] },
  { id: 'esophagus', name: 'Esophagus', system: 'digestive', color: '#cf8a77', organ: 'esophagus', away: [-0.36, 0.06, 0.05] },
  { id: 'heart', name: 'Heart', system: 'cardiovascular', color: '#b52a34', organ: 'heart', away: [0.03, 0.03, 0.36] },
  { id: 'lungs', name: 'Lungs', system: 'respiratory', color: '#e2918f', organ: 'lungs', away: [0, 0.05, -0.26] },
  { id: 'liver', name: 'Liver', system: 'digestive', color: '#8f3a2c', organ: 'liver', away: [-0.36, 0, 0.12] },
  { id: 'gallbladder', name: 'Gallbladder', system: 'digestive', color: '#6f9a3e', organ: 'gallbladder', away: [-0.3, -0.1, 0.28] },
  { id: 'stomach', name: 'Stomach', system: 'digestive', color: '#dd8f7c', organ: 'stomach', away: [0.34, 0.04, 0.16] },
  { id: 'spleen', name: 'Spleen', system: 'cardiovascular', color: '#7b2f4d', organ: 'spleen', away: [0.42, -0.1, -0.06] },
  { id: 'pancreas', name: 'Pancreas', system: 'digestive', color: '#e0a955', organ: 'pancreas', away: [0.02, 0.02, 0.4] },
  { id: 'kidneys', name: 'Kidneys', system: 'urinary', color: '#a4423a', organ: 'kidneys', away: [0, -0.03, -0.36] },
  { id: 'small-intestine', name: 'Small intestine', system: 'digestive', color: '#e3a17f', organ: 'small-intestine', away: [0, -0.08, 0.36] },
  { id: 'large-intestine', name: 'Large intestine', system: 'digestive', color: '#cf8460', organ: 'large-intestine', away: [0.34, -0.14, 0.08] },
  { id: 'appendix', name: 'Appendix', system: 'digestive', color: '#c4504a', organ: 'appendix', away: [-0.28, -0.04, 0.2] },
  { id: 'rectum', name: 'Rectum', system: 'digestive', color: '#b8705c', organ: 'rectum', away: [-0.24, -0.16, -0.1] },
]
export const LAYERS = [
  { id: 'skin', name: 'Skin' }, { id: 'skeleton', name: 'Skeleton, bladder & airways' },
] as const
