/** The left menu of a laboratory: Dashboard, Learn, Explore, Practise, You. One item can open a list of categories below it. */
import { useEffect, useState, type ComponentType } from 'react'
import { ArrowLeft, ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'

export type Icon = ComponentType<{ className?: string }>
export type NavItem = { view: string; name: string; icon: Icon; note?: string }
export type NavGroup = { name?: string; icon?: Icon; text?: string; items: NavItem[] }
export type SubMenu = { view: string; all: string; total: number; items: { id: string; name: string; count: number }[]; current?: string; onPick: (id?: string) => void }

const row = 'flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium'

type Props = { name: string; storageKey: string; groups: NavGroup[]; view: string; narrow?: boolean; sub?: SubMenu; onGo: (view: string) => void; onExit: () => void; exitName: string }

/**
 * Names beside icons, icons alone when folded or on small screens, where the menu button opens the names over the page.
 * `narrow` is for benches and simulations: icons alone at every size, and the names open over the page so the bench keeps its width.
 */
export function LabSidebar({ name, storageKey, groups, view, narrow, sub, onGo, onExit, exitName }: Props) {
  const [unfolded, setOpen] = useState(() => localStorage.getItem(storageKey) !== 'folded'), [over, setOver] = useState(false), [list, setList] = useState(true)
  const open = unfolded && !narrow, inSub = Boolean(sub) && view === sub!.view
  const fold = (v: boolean) => { setOpen(v); localStorage.setItem(storageKey, v ? 'open' : 'folded') }
  useEffect(() => {
    if (!over) return undefined
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOver(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [over])
  const press = (v: string) => {
    if (sub?.view !== v) { setOver(false); onGo(v); return }
    // The first press shows everything with the categories underneath; the next one folds the categories.
    if (inSub && !sub.current && !narrow) { setList(!list); return }
    setList(true)
    sub.onPick()
  }
  const text = over ? 'inline' : open ? 'hidden lg:inline' : 'hidden', head = over ? 'block' : open ? 'hidden lg:block' : 'hidden'
  return (
    <>
      {over && <><div className='w-14 shrink-0' /><button type='button' aria-label='Close the menu' onClick={() => setOver(false)} className='absolute inset-0 z-40 bg-slate-950/40' /></>}
      <nav aria-label={`${name} laboratory`} className={`flex shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-slate-200 bg-white py-3 ${over ? 'absolute inset-y-0 left-0 z-50 w-64 max-w-[85vw] shadow-xl' : `w-14 ${open ? 'lg:w-56' : ''}`}`}>
        <button type='button' aria-expanded={over} aria-label={over ? 'Close the menu' : 'Open the menu'} title={over ? undefined : 'Open the menu'} onClick={() => setOver(!over)} className={`${row} mx-2 mb-1 text-xs text-slate-700 hover:bg-slate-100 ${over ? '' : 'lg:hidden'}`}>{over ? <X className='h-4 w-4' /> : <Menu className='h-4 w-4' />}{over && 'Close menu'}</button>
        <div className='mx-2 mb-1 flex items-center justify-between'>
          <button type='button' onClick={onExit} title={`Back to ${exitName}`} aria-label={`Back to ${exitName}`} className={`${row} text-xs text-slate-600 hover:bg-slate-100`}><ArrowLeft className='h-4 w-4 shrink-0' /><span className={text}>{exitName}</span></button>
          {open && !over && <button type='button' aria-label='Fold the menu' title='Fold the menu' onClick={() => fold(false)} className='hidden rounded-md p-2 text-slate-500 hover:bg-slate-100 lg:block'><PanelLeftClose className='h-4 w-4' /></button>}
        </div>
        {!open && !over && <button type='button' aria-label='Unfold the menu' title='Unfold the menu' onClick={() => (narrow ? setOver(true) : fold(true))} className='mx-2 hidden rounded-md px-2.5 py-2 text-slate-500 hover:bg-slate-100 lg:block'><PanelLeftOpen className='h-4 w-4' /></button>}
        <p className={`mx-4 my-2 text-base leading-tight font-semibold ${head}`}>{name}</p>
        {groups.map((g) => (
          <div key={g.name || 'top'} className='mt-1.5 border-t border-slate-100 pt-1.5'>
            {g.name && <p className={`mx-4 pt-1 pb-0.5 text-xs font-semibold text-slate-500 ${head}`}>{g.name}</p>}
            {g.items.map((n) => {
              const mine = sub?.view === n.view, shown = mine && inSub && list
              return (
                <div key={n.view}>
                  <button type='button' title={n.name} aria-label={n.name} aria-current={view === n.view ? 'page' : undefined} aria-expanded={mine ? shown : undefined} onClick={() => press(n.view)} className={`${row} mx-2 my-px w-[calc(100%-1rem)] text-left text-[13px] ${view === n.view ? 'bg-red-50 text-primary' : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'}`}><n.icon className='h-4 w-4 shrink-0' /><span className={text}>{n.name}</span>{mine && <span className={`ml-auto ${text}`}><ChevronDown className={`h-4 w-4 transition ${shown ? 'rotate-180' : ''}`} /></span>}</button>
                  {shown && (
                    <ul aria-label={`${n.name} categories`} className={`mr-2 mb-1 ml-[1.625rem] border-l border-slate-200 pl-2 ${head}`}>
                      {[{ id: undefined, name: sub.all, count: sub.total }, ...sub.items].map((c) => (
                        <li key={c.id ?? 'all'}><button type='button' aria-current={sub.current === c.id ? 'true' : undefined} onClick={() => { setOver(false); sub.onPick(c.id) }} className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs ${sub.current === c.id ? 'font-semibold text-primary' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}>{c.name}<span className='text-slate-500 tabular-nums'>{c.count}</span></button></li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </nav>
    </>
  )
}
