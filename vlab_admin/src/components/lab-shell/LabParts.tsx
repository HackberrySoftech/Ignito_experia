/** The parts of a laboratory's pages. They use the full width of the screen. */
import type { ReactNode } from 'react'
import { ArrowRight, ChevronRight, Search } from 'lucide-react'
import type { Icon, NavGroup } from './LabSidebar'

export const CARD = 'rounded-xl border border-slate-200 bg-white'
export const CARDS = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-4'
export const FIELD = 'h-9 rounded-md border border-slate-300 bg-white px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40'
export const PRIMARY = 'rounded-md bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-50'
/** Small buttons at the right end of a card. */
export const CARD_FOOT = 'mt-1 flex flex-wrap items-center justify-between gap-2'
export const PRIMARY_SM = 'ml-auto w-32 shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90 disabled:opacity-50'
export const SECONDARY_SM = 'shrink-0 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-primary disabled:opacity-50'
export const SECONDARY = 'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-primary disabled:opacity-50'

export function LabPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return <div className='space-y-5 p-4 sm:p-6'><header><h1 className='text-2xl font-bold text-slate-900'>{title}</h1>{intro && <p className='mt-1 max-w-4xl text-sm text-slate-600'>{intro}</p>}</header>{children}</div>
}
export const LabEmpty = ({ children }: { children: ReactNode }) => <div className='rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600'>{children}</div>

/** Dashboard frame: a heading with a picture, then the sections. */
export function LabHome({ title, intro, picture, search, children }: { title: string; intro: string; picture?: ReactNode; search?: { placeholder: string; onSearch: (q: string) => void }; children: ReactNode }) {
  return (
    <div>
      <header className='border-b border-slate-200 bg-white'>
        <div className='grid md:grid-cols-[1.4fr_1fr]'>
          <div className='flex flex-col justify-center px-4 py-7 sm:px-6'>
            <h1 className='text-2xl leading-tight font-bold text-slate-900 lg:text-3xl'>{title}</h1>
            <p className='mt-2 max-w-2xl text-sm leading-relaxed text-slate-600'>{intro}</p>
            {search && (
              <form role='search' className='relative mt-4 max-w-xl' onSubmit={(e) => { e.preventDefault(); search.onSearch(String(new FormData(e.currentTarget).get('q') || '').trim()) }}>
                <Search className='pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-500' /><input name='q' aria-label={search.placeholder} placeholder={search.placeholder} className={`${FIELD} h-10 w-full pl-9`} />
              </form>
            )}
          </div>
          <div className='hidden h-52 md:block'>{picture}</div>
        </div>
      </header>
      <div className='space-y-6 p-4 sm:p-6'>{children}</div>
    </div>
  )
}

/** The one thing to do now. */
export function NextStep({ icon: I, label, title, note, action, onAction, other }: { icon: Icon; label: string; title: string; note?: string; action: string; onAction: () => void; other?: { name: string; onClick: () => void } }) {
  return (
    <section aria-label='What to do next' className={`${CARD} flex flex-wrap items-center gap-4 p-4 shadow-sm`}>
      <span className='grid h-12 w-12 shrink-0 place-items-center rounded-full bg-red-50 text-primary'><I className='h-5 w-5' /></span>
      <div className='min-w-48 flex-1'><p className='text-xs text-slate-600'>{label}</p><p className='text-base font-semibold text-slate-900'>{title}</p>{note && <p className='text-xs text-slate-600'>{note}</p>}</div>
      <div className='flex flex-wrap gap-2'>
        {other && <button type='button' onClick={other.onClick} className='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-primary'>{other.name}</button>}
        <button type='button' onClick={onAction} className='inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90'>{action}<ArrowRight className='h-4 w-4' /></button>
      </div>
    </section>
  )
}
export const NextStepLoading = () => <div className='h-[82px] animate-pulse rounded-xl bg-slate-200/60' role='status' aria-label='Loading your progress' />

export type ColumnItem = { key: string; name: string; note?: string; icon?: Icon; onClick: () => void }
export function Column({ title, icon: I, text, items }: { title: string; icon: Icon; text?: string; items: ColumnItem[] }) {
  return (
    <section className={`${CARD} p-4`}>
      <h2 className='flex items-center gap-2.5 text-base font-semibold text-slate-900'><span className='grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-50 text-primary'><I className='h-4 w-4' /></span>{title}</h2>
      {text && <p className='mt-1.5 text-xs leading-relaxed text-slate-600'>{text}</p>}
      <ul className='mt-3 space-y-1.5'>{items.map((i) => (
        <li key={i.key}><button type='button' onClick={i.onClick} className='group flex w-full items-center gap-3 rounded-lg border border-slate-200 p-3 text-left hover:border-primary/60 hover:bg-slate-50'>
          {i.icon && <i.icon className='h-5 w-5 shrink-0 text-primary' />}<span className='min-w-0 flex-1'><span className='block text-sm font-medium text-slate-900'>{i.name}</span>{i.note && <span className='block text-xs text-slate-600'>{i.note}</span>}</span><ChevronRight className='h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary' />
        </button></li>
      ))}</ul>
    </section>
  )
}
/** Learn, Explore and Practise, with the same links as the menu. */
export const Columns = ({ groups, onGo }: { groups: NavGroup[]; onGo: (view: string) => void }) => (
  <div className='grid items-start gap-4 lg:grid-cols-3'>{groups.filter((g) => g.text).map((g, n) => <Column key={g.name} title={`${n + 1}. ${g.name}`} icon={g.icon!} text={g.text} items={g.items.map((i) => ({ key: i.view, name: i.name, note: i.note, icon: i.icon, onClick: () => onGo(i.view) }))} />)}</div>
)
