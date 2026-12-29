import { createLazyFileRoute, Navigate, useNavigate, useSearch } from '@tanstack/react-router'
import SciencePlayer from '@/features/science-lab/Player'
import { findDefinition } from '@/features/science-lab/registry'

/**
 * /student/science-lab?sim=<id> — kept for old and owner-preview links.
 * Chemistry simulations live inside the Chemistry Lab and mathematics in /student/math-lab; links to them redirect.
 * A physics simulation still opens here; the physics catalogue redirects to the Physics Lab.
 */
function ScienceLab() {
  const search = useSearch({ from: '/_authenticated/student/science-lab' })
  const navigate = useNavigate()
  const sim = search.sim ? findDefinition(search.sim) : null
  const subject = search.subject ?? sim?.subject ?? 'chemistry'
  if (subject === 'mathematics') return <Navigate to='/student/math-lab' search={{ sim: search.sim, category: search.category }} replace />
  if (subject === 'chemistry') return <Navigate to='/student/chemistry' search={{ view: 'simulations', sim: search.sim, category: search.category }} replace />
  if (!search.sim) return <Navigate to='/student/physics-lab' replace />
  return <div className='h-screen min-h-0'><SciencePlayer simId={search.sim} onBack={() => navigate({ to: '/student/physics-lab' })} /></div>
}

export const Route = createLazyFileRoute('/_authenticated/student/science-lab/')({ component: ScienceLab })
