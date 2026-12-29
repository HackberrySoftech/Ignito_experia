import { useEffect } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { FlaskConical } from 'lucide-react'
import { Home } from './Home'
import { NAV, viewOf } from './nav'
import { LabSidebar } from '@/components/lab-shell/LabSidebar'
import '@/components/lab-shell/lab-shell.css'
import { useLab } from './store'
import { Failed, Loading, Page } from './ui'
import { Inventory } from './views/Inventory'
import { Learn } from './views/Learn'
import { ExperimentLibrary, ReactionLibrary } from './views/Libraries'
import { PeriodicTable } from './views/PeriodicTable'
import { Attempts, Saved, StudentReport } from './views/Records'
import { useSimulations } from '@/features/science-lab/Catalog'
import { categoryOf, Simulations } from './views/Simulations'
import Workspace from './views/Workspace'
import './chemistry.css'

export default function ChemistryLab() {
  const search = useSearch({ strict: false }), navigate = useNavigate()
  const ds = useLab((s) => s.ds), loadError = useLab((s) => s.loadError), loadScience = useLab((s) => s.loadScience)
  useEffect(() => { loadScience() }, [loadScience])
  const view = viewOf(search), sims = useSimulations('chemistry'), full = view === 'workspace' || Boolean(search.sim && view === 'simulations')
  const go = (s) => navigate({ to: '/student/chemistry', search: s })
  const start = (experiment) => go({ view: 'workspace', experiment })
  const addToShelf = (c) => {
    const s = useLab.getState()
    if (s.tray.includes(c.id) || s.toggleTray(c.id)) s.setPick(c.id)
    go({ view: 'workspace' })
  }
  const body = () => {
    switch (view) {
      case 'home': return <Home go={go} />
      case 'inventory': return <Inventory onUse={(id) => addToShelf({ id })} />
      case 'workspace': return <Workspace key={search.experiment || search.saved || 'free'} experimentId={search.experiment} savedId={search.saved} onReport={(id) => go({ view: 'reports', report: id })} />
      case 'experiments': return <ExperimentLibrary key={search.category} initial={search.category} onStart={start} onReport={(id) => go({ view: 'reports', report: id })} />
      case 'reactions': return <ReactionLibrary onUse={() => go({ view: 'workspace' })} />
      case 'attempts': return <Attempts mode='all' onContinue={start} onReport={(id) => go({ view: 'reports', report: id })} onBrowse={() => go({ view: 'experiments' })} />
      case 'saved': return <Saved onOpen={(id) => go({ view: 'workspace', saved: String(id) })} onContinue={start} />
      case 'reports': return search.report ? <StudentReport id={search.report} onBack={() => go({ view: 'reports' })} /> : <Attempts mode='reports' onContinue={start} onReport={(id) => go({ view: 'reports', report: id })} onBrowse={() => go({ view: 'experiments' })} />
      case 'learn': return <Learn />
      default: return <Page title='Periodic table' intro='Select an element to see its structure, properties and reactions.' action={<button type='button' onClick={() => go({ view: 'workspace' })} className='flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90'><FlaskConical className='h-4 w-4' />Open the laboratory workspace</button>}><PeriodicTable initial={search.element} onAdd={addToShelf} /></Page>
    }
  }
  return (
    <div className='chem chem-shell'>
      <LabSidebar name='Chemistry' storageKey='chemistry-lab-menu' groups={NAV} view={view} narrow={full} onGo={(v) => go({ view: v })}
        sub={{ view: 'simulations', all: 'All simulations', total: sims.list.length, items: sims.categories, current: categoryOf(search), onPick: (category) => go({ view: 'simulations', category }) }} exitName='My Labs' onExit={() => navigate({ to: '/student/my-labs' })} />
      <main className={`min-h-0 min-w-0 flex-1 ${full ? 'overflow-hidden' : 'overflow-y-auto bg-slate-50'}`}>
        {view === 'simulations' ? <Simulations key={search.category} sims={sims} category={search.category} sim={search.sim} go={go} /> : loadError ? <Failed onRetry={loadScience}>{loadError}</Failed> : !ds ? <Loading>Loading the laboratory data…</Loading> : body()}
      </main>
    </div>
  )
}
