/** Viewport on the left, tabs on the right. The side panel can be folded away. */
import { useRef, type ReactNode } from 'react'
import { ArrowLeft, ChevronRight, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { ViewerBar } from './components/ViewerBar'
import { Stage } from './scene/Stage'
import { LAB_INFO, useLab } from './lab'
import { useBio, type Tab } from './store'
import type { V3 } from './types'

export type Panel = { id: Tab; name: string; body: ReactNode }
export const LIGHT = 'bg-[radial-gradient(circle_at_50%_38%,#ffffff,#eceff3_85%)]'
interface Props {
  title: string; crumb: string; onBack?: () => void
  scene?: ReactNode; stage?: { id: string; home?: V3; target?: V3; min?: number; wide?: number }
  /** Shown in place of the 3D stage. */
  view?: ReactNode
  panels: Panel[]; bar?: { tools?: boolean; canExplode?: boolean; cut?: boolean }; bottom?: ReactNode; corner?: ReactNode; actions?: ReactNode
}
export function Workspace({ title, crumb, onBack, scene, stage, view, panels, bar = {}, bottom, corner, actions }: Props) {
  const box = useRef<HTMLDivElement>(null), lab = useLab(), tab = useBio((s) => s.tab), side = useBio((s) => s.side), set = useBio((s) => s.set), now = panels.find((p) => p.id === tab) ?? panels[0]
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen?.() }
  return (
    <div className='flex h-full min-h-0 flex-col'>
      <header className='flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 py-2'>
        {onBack && <button type='button' onClick={onBack} aria-label={`Back to ${crumb}`} title={`Back to ${crumb}`} className='grid h-8 w-8 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50'><ArrowLeft className='h-4 w-4' /></button>}
        <div className='min-w-0 flex-1'>
          <nav aria-label='Breadcrumb' className='flex items-center gap-1 text-[11px] text-slate-500'><button type='button' onClick={() => useBio.getState().go('home')} className='hover:text-primary'>{LAB_INFO[lab].name}</button><ChevronRight className='h-3 w-3' />{onBack ? <button type='button' onClick={onBack} className='hover:text-primary'>{crumb}</button> : <span>{crumb}</span>}</nav>
          <h1 className='truncate text-sm font-semibold text-slate-900'>{title}</h1>
        </div>
        {actions}
        <button type='button' aria-expanded={side} title={side ? 'Hide side panel' : 'Show side panel'} aria-label={side ? 'Hide side panel' : 'Show side panel'} onClick={() => set({ side: !side })} className='grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-100'>{side ? <PanelRightClose className='h-4 w-4' /> : <PanelRightOpen className='h-4 w-4' />}</button>
      </header>
      <div className='flex min-h-0 flex-1 flex-col md:flex-row'>
        <div ref={box} className={`relative min-h-[46%] min-w-0 flex-1 overflow-hidden ${LIGHT}`}>
          {view ?? <Stage {...stage!}>{scene}</Stage>}
          <div className='pointer-events-none absolute inset-x-3 top-3 z-[2] flex items-start justify-between gap-3'>
            <div className='space-y-2'>{corner}</div>
            {!view && <ViewerBar {...bar} fullscreen={fullscreen} />}
          </div>
          {bottom && <div className='pointer-events-none absolute inset-x-3 bottom-3 z-[2] flex flex-col items-center gap-2'>{bottom}</div>}
        </div>
        {side && (
          <aside className='flex min-h-0 w-full flex-1 flex-col border-l border-slate-200 bg-white md:w-[330px] md:flex-none xl:w-[370px]'>
            <div role='tablist' className='flex shrink-0 border-b border-slate-200 px-2'>{panels.map((p) => <button key={p.id} type='button' role='tab' aria-selected={p.id === now.id} onClick={() => set({ tab: p.id })} className={`-mb-px flex-1 border-b-2 px-1.5 py-2.5 text-xs font-semibold ${p.id === now.id ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{p.name}</button>)}</div>
            <div role='tabpanel' key={now.id} className='min-h-0 flex-1 space-y-4 overflow-y-auto p-4'>{now.body}</div>
          </aside>
        )}
      </div>
    </div>
  )
}
