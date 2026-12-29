import { createLazyFileRoute, useSearch } from '@tanstack/react-router'
import PhysicsVirtualLab from '@/features/physics'
import { SimulationSessionBar } from '@/components/lab-session/SimulationSessionBar'

/** /student/physics-lab[?view=<page>&category=<branch>|experiment=<id>] */
function PhysicsLabPage() {
  const search = useSearch({ from: '/_authenticated/student/physics-lab' })
  return (
    <div className='flex h-svh min-h-0 flex-col'>
      <SimulationSessionBar labLabel='Physics Virtual Lab' />
      <div className='min-h-0 flex-1'><PhysicsVirtualLab search={search} /></div>
    </div>
  )
}

export const Route = createLazyFileRoute('/_authenticated/student/physics-lab/')({ component: PhysicsLabPage })
