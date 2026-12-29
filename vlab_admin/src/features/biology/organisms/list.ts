/** Published organisms and cells, kept by slug for pictures and links. */
import { useMemo } from 'react'
import { useContent, type ListOf, type OrganismCard } from '../content'

export const known = new Map<string, OrganismCard>()
export function useOrganisms() {
  const q = useContent<ListOf<OrganismCard>>('/organisms?limit=200')
  const items = useMemo(() => { q.data?.items.forEach((o) => known.set(o.slug, o)); return q.data?.items ?? null }, [q.data])
  return { ...q, items }
}
export const BLOOD = ['red-blood-cells', 'white-blood-cells', 'platelets', 'blood-components']
/** Groups used as filters. The key is also a valid `id` of the library page. */
export const GROUPS: { id: string; name: string; types: string[] }[] = [
  { id: 'bacteria', name: 'Bacteria', types: ['bacterium'] }, { id: 'viruses', name: 'Viruses', types: ['virus'] }, { id: 'fungi', name: 'Fungi', types: ['fungus'] }, { id: 'parasites', name: 'Parasites', types: ['protozoan', 'helminth'] }, { id: 'cells', name: 'Cells', types: ['cell'] },
]
export const isBlood = (o: OrganismCard) => o.organismType === 'blood-cell'
