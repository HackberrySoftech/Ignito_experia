/**
 * Disease library, from the shared anatomy data. No disease variants were supplied as GLB files, so every change is
 * drawn on the original healthy organ: `fx` colours, swells or shrinks its surface and adds objects such as stones.
 */
import * as anatomy from '@biology/data/anatomy.js'
import type { Disease } from '../types'

export const DISEASE_GROUPS = anatomy.DISEASE_GROUPS as { id: Disease['system']; name: string }[]
export const DISEASES = anatomy.DISEASES as unknown as Disease[]
export const findDisease = (id?: string | null) => DISEASES.find((d) => d.id === id)
export const diseasesOf = (organId: string) => DISEASES.filter((d) => d.organ === organId)
