/** Connects one laboratory to its address. Runs in the browser: no lab session, container or tokens. */
import { useCallback } from 'react'
import { useNavigate } from '@tanstack/react-router'
import BiologyLab from './index'
import { LAB_INFO, type Lab } from './lab'
import type { BiologySearch } from './search'
import type { View } from './types'

export function LabPage({ lab, search }: { lab: Lab; search: BiologySearch }) {
  const navigate = useNavigate(), to = LAB_INFO[lab].path
  const go = useCallback((v: View, id?: string, disease?: string) => void navigate({ to, search: { view: v === 'home' ? undefined : v, id, disease } }), [navigate, to])
  return <div className='h-screen min-h-0'><BiologyLab key={lab} lab={lab} view={search.view ?? 'home'} id={search.id} disease={search.disease} onGo={go} onExit={() => void navigate({ to: '/student/lab-catalogue' })} /></div>
}
