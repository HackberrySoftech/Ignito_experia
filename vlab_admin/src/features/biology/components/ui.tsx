/** Small controls shared by the Biology Lab panels. */
import type { ReactNode } from 'react'

export function Slider({ label, value, min, max, step = 1, onChange, format }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className='block text-xs'>
      <span className='flex justify-between gap-2 text-slate-600'><span>{label}</span><span className='font-semibold text-slate-900 tabular-nums'>{format ? format(value) : value}</span></span>
      <input type='range' className='mt-1 w-full accent-primary' min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}
export function Choice<T extends string>({ label, value, options, onChange, columns = 2 }: { label?: string; value: T | null; options: { id: T; name: string }[]; onChange: (v: T) => void; columns?: 1 | 2 | 3 }) {
  return (
    <fieldset>
      {label && <legend className='mb-1 text-xs text-slate-600'>{label}</legend>}
      <div className={`grid gap-1 ${columns === 1 ? 'grid-cols-1' : columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {options.map((o) => (
          <button key={o.id} type='button' aria-pressed={value === o.id} onClick={() => onChange(o.id)}
            className={`rounded-md border px-2 py-1.5 text-left text-xs font-medium transition ${value === o.id ? 'border-primary bg-red-50 text-red-950' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'}`}>{o.name}</button>
        ))}
      </div>
    </fieldset>
  )
}
export function Button({ children, onClick, tone = 'primary', disabled, title }: { children: ReactNode; onClick: () => void; tone?: 'primary' | 'plain' | 'danger'; disabled?: boolean; title?: string }) {
  const c = { primary: 'bg-primary text-white hover:bg-primary/90', plain: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50', danger: 'bg-rose-600 text-white hover:bg-rose-700' }[tone]
  return <button type='button' title={title} disabled={disabled} onClick={onClick} className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${c}`}>{children}</button>
}
export function Stat({ label, value, unit, tone }: { label: string; value: string | number; unit?: string; tone?: 'good' | 'warn' | 'bad' }) {
  const c = tone === 'bad' ? 'text-rose-700' : tone === 'warn' ? 'text-amber-700' : 'text-slate-900'
  return <div className='rounded-lg border border-slate-200 bg-white px-2.5 py-2'><p className='text-[11px] leading-tight text-slate-500'>{label}</p><p className={`mt-0.5 text-lg leading-none font-semibold tabular-nums ${c}`}>{value}{unit && <span className='ml-1 text-[11px] font-medium text-slate-500'>{unit}</span>}</p></div>
}
export const Section = ({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) => <section className='space-y-2'><div className='flex items-center justify-between'><h3 className='text-xs font-semibold text-slate-900'>{title}</h3>{right}</div>{children}</section>
export const Note = ({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) => <p className={`rounded-md px-2.5 py-2 text-xs leading-relaxed ${tone === 'warn' ? 'bg-amber-50 text-amber-900' : 'bg-slate-100 text-slate-800'}`}>{children}</p>
export const Bullets = ({ items }: { items: string[] }) => <ul className='list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-700 marker:text-primary'>{items.map((i) => <li key={i}>{i}</li>)}</ul>
export const axis = { tick: { fontSize: 10, fill: '#64748b' }, stroke: '#cbd5e1', tickLine: false } as const
/** Chart data as a copy: Recharts freezes the array it is given, and the simulation keeps writing to its own. */
export const rows = <T extends object>(history: T[]): T[] => history.map((r) => ({ ...r }))
