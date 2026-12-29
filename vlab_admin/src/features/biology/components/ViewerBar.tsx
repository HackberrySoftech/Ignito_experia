/** Camera, section, transparency, exploded view and labels. */
import { useState, type ReactNode } from 'react'
import { Box, Layers, Maximize, RotateCcw, Scissors, Tag, ZoomIn, ZoomOut, Ghost } from 'lucide-react'
import { useBio, type CameraPreset } from '../store'

const Btn = ({ on, label, onClick, children }: { on?: boolean; label: string; onClick: () => void; children: ReactNode }) => (
  <button type='button' title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={`grid h-8 min-w-8 place-items-center rounded-md px-1.5 text-xs font-medium transition ${on ? 'bg-primary text-white' : 'text-slate-700 hover:bg-slate-100'}`}>{children}</button>
)
/** `cut` shows only the depth control: the cut itself is switched with the model buttons. */
export function ViewerBar({ tools, canExplode, cut, fullscreen }: { tools?: boolean; canExplode?: boolean; cut?: boolean; fullscreen: () => void }) {
  const s = useBio()
  const [open, setOpen] = useState<'explode' | null>(null)
  const presets: [CameraPreset, string][] = [['front', 'Front'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right'], ['top', 'Top']]
  return (
    <div className='pointer-events-auto flex max-w-full flex-col items-end gap-1.5'>
      <div className='flex flex-wrap items-center justify-end gap-0.5 rounded-lg border border-slate-200 bg-white/92 shadow-sm p-1 backdrop-blur'>
        <div className='hidden sm:contents'>{presets.map(([id, name]) => <Btn key={id} label={`${name} view`} onClick={() => s.look({ preset: id })}>{name}</Btn>)}
        <span className='mx-1 h-5 w-px bg-slate-200' /></div>
        <Btn label='Zoom in' onClick={() => s.look({ zoom: 0.75 })}><ZoomIn className='h-4 w-4' /></Btn>
        <Btn label='Zoom out' onClick={() => s.look({ zoom: 1.33 })}><ZoomOut className='h-4 w-4' /></Btn>
        {tools && <>
          <span className='mx-1 h-5 w-px bg-slate-200' />
          <Btn label='Section cut' on={s.section.on} onClick={() => s.set({ section: { ...s.section, on: !s.section.on } })}><Scissors className='h-4 w-4' /></Btn>
          <Btn label='See-through' on={s.xray} onClick={() => s.set({ xray: !s.xray })}><Ghost className='h-4 w-4' /></Btn>
          {canExplode && <Btn label='Exploded view' on={s.explode > 0} onClick={() => { const on = s.explode > 0; s.set({ explode: on ? 0 : 0.7 }); setOpen(on ? null : 'explode') }}><Layers className='h-4 w-4' /></Btn>}
          <Btn label='Labels' on={s.labels} onClick={() => s.set({ labels: !s.labels })}><Tag className='h-4 w-4' /></Btn>
        </>}
        <span className='mx-1 h-5 w-px bg-slate-200' />
        <Btn label='Reset view' onClick={() => { s.resetViewer(); setOpen(null) }}><RotateCcw className='h-4 w-4' /></Btn>
        <Btn label='Full screen' onClick={fullscreen}><Maximize className='h-4 w-4' /></Btn>
      </div>
      {(tools || cut) && s.section.on && (
        <div className='flex items-center gap-2 rounded-lg border border-slate-200 bg-white/92 shadow-sm px-2 py-1.5 text-xs text-slate-700'>
          <Box className='h-3.5 w-3.5' />
          {([['z', 'Front'], ['x', 'Side'], ['y', 'Top']] as const).map(([a, n]) => <Btn key={a} label={`Cut from the ${n.toLowerCase()}`} on={s.section.axis === a} onClick={() => s.set({ section: { ...s.section, axis: a } })}>{n}</Btn>)}
          <input aria-label='Cut depth' type='range' min={-1} max={1} step={0.01} value={-s.section.pos} onChange={(e) => s.set({ section: { ...s.section, pos: -Number(e.target.value) } })} className='w-32 accent-primary' />
        </div>
      )}
      {open === 'explode' && s.explode > 0 && (
        <label className='flex items-center gap-2 rounded-lg border border-slate-200 bg-white/92 shadow-sm px-3 py-2 text-xs text-slate-700'>Spread<input type='range' min={0.05} max={1} step={0.05} value={s.explode} onChange={(e) => s.set({ explode: Number(e.target.value) })} className='w-32 accent-primary' /></label>
      )}
    </div>
  )
}
