/** Round field of view of the microscope: drag moves the slide, the wheel focuses, a click names what lies under the pointer. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useContent, type ListOf, type OrganismCard, type SpecimenCard } from '../content'
import { drawField, hitAt, type FieldConfig, type Hit, type Look } from './draw'

/** Published slides and the organisms on them. */
export function useSlides() {
  const s = useContent<ListOf<SpecimenCard>>('/specimens?limit=200'), o = useContent<ListOf<OrganismCard>>('/organisms?limit=200')
  const models = useMemo(() => { const m = new Map((o.data?.items ?? []).map((x) => [x.slug, x])); return (slug: string) => m.get(slug) }, [o.data])
  return { slides: s.data?.items ?? null, models, ready: Boolean(s.data && o.data), error: s.error || o.error, notReady: s.notReady || o.notReady, retry: () => { s.retry(); o.retry() } }
}
export type ModelsOf = ReturnType<typeof useSlides>['models']
export interface Optics { blur: number; brightness: number; contrast: number }
const CLEAR: Optics = { blur: 0, brightness: 1, contrast: 1 }
const nice = (um: number) => [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].filter((v) => v <= um * 0.3).pop() ?? 1

export function Eyepiece({ config, models, x, y, um, optics = CLEAR, look, lookKey, onMove, onFocus, onName, names = true, label }: { config: FieldConfig | null; models: ModelsOf; x: number; y: number; um: number; optics?: Optics; look?: (m: any) => Look; lookKey?: string; onMove?: (dx: number, dy: number) => void; onFocus?: (d: number) => void; onName?: (h: Hit) => void; names?: boolean; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), hits = useRef<Hit[]>([]), [over, setOver] = useState<{ hit: Hit; fixed: boolean } | null>(null), drag = useRef<{ x: number; y: number; moved: boolean } | null>(null), wheel = useRef(onFocus)
  wheel.current = onFocus
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const c = ref.current?.getContext('2d')
      if (!c) return
      if (!config) { hits.current = []; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#fdfdf8'; c.fillRect(0, 0, 900, 900); return }
      hits.current = drawField(c, 900, { config, models, look, x, y, um })
    })
    return () => cancelAnimationFrame(id)
  }, [config, models, x, y, um, lookKey])
  useEffect(() => { setOver(null) }, [config, um])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const f = (e: WheelEvent) => { if (!wheel.current) return; e.preventDefault(); wheel.current(Math.sign(e.deltaY) * (e.shiftKey ? 5 : 1)) }
    el.addEventListener('wheel', f, { passive: false })
    return () => el.removeEventListener('wheel', f)
  }, [])
  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: x + ((e.clientX - r.left) / r.width - 0.5) * um, y: y + ((e.clientY - r.top) / r.height - 0.5) * um, k: um / r.width } }
  const bar = nice(um), sharp = optics.blur < 2.5
  const spot = over && { left: ((over.hit.x - x) / um + 0.5) * 100, top: ((over.hit.y - y) / um + 0.5) * 100, w: Math.max(3, (over.hit.r / um) * 200) }
  return (
    <div ref={box} role='img' aria-label={label} className={`relative aspect-square w-full touch-none overflow-hidden rounded-full bg-white shadow-[0_0_0_10px_#1f2a31,0_12px_34px_rgba(15,40,55,.35)] select-none ${onMove ? 'cursor-grab active:cursor-grabbing' : ''}`}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false }; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => {
        const p = at(e), d = drag.current
        if (d) { const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!onMove || (!d.moved && Math.hypot(dx, dy) < 4)) return; d.moved = true; d.x = e.clientX; d.y = e.clientY; onMove(-dx * p.k, -dy * p.k); setOver(null); return }
        if (!names || over?.fixed) return
        const h = sharp ? hitAt(hits.current, p.x, p.y) : undefined
        setOver(h ? { hit: h, fixed: false } : null)
      }}
      onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d || d.moved || !names || !sharp) return; const p = at(e), h = hitAt(hits.current, p.x, p.y); setOver(h ? { hit: h, fixed: true } : null); if (h) onName?.(h) }}
      onPointerLeave={() => setOver((o) => (o?.fixed ? o : null))}>
      <canvas ref={ref} width={900} height={900} className='h-full w-full' style={{ filter: `blur(${optics.blur.toFixed(2)}px) brightness(${optics.brightness.toFixed(3)}) contrast(${optics.contrast.toFixed(3)})` }} />
      <div className='pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_46px_14px_rgba(12,24,32,.5)]' />
      {spot && over && spot.left > 0 && spot.left < 100 && <>
        <span className='pointer-events-none absolute rounded-full border-2 border-teal-600 bg-teal-300/10' style={{ left: `${spot.left}%`, top: `${spot.top}%`, width: `${spot.w}%`, height: `${spot.w}%`, transform: 'translate(-50%,-50%)' }} />
        <span className='pointer-events-none absolute z-[1] max-w-56 rounded-md bg-slate-900/90 px-2.5 py-1.5 text-xs text-white shadow' style={{ left: `${Math.min(66, Math.max(16, spot.left))}%`, top: `${spot.top > 60 ? spot.top - spot.w / 2 - 3 : spot.top + spot.w / 2 + 2}%`, transform: spot.top > 60 ? 'translate(-50%,-100%)' : 'translate(-50%,0)' }}><strong className='block font-semibold'>{over.hit.name}</strong>{over.fixed && <span className='text-slate-200'>{over.hit.text}</span>}</span>
      </>}
      {config && <div className='pointer-events-none absolute bottom-[9%] left-1/2 -translate-x-1/2 text-center text-[11px] font-semibold' style={{ width: `${(bar / um) * 100}%` }}><span className='block h-[3px] bg-slate-900 outline outline-1 outline-white/70' /><span className='rounded bg-white/75 px-1 whitespace-nowrap text-slate-900'>{bar} µm</span></div>}
    </div>
  )
}
/** Small still picture of a slide, for cards and captured fields. */
export function FieldPicture({ config, models, um = 90, x = 40, y = 60, className = '', look, lookKey }: { config: FieldConfig; models: ModelsOf; um?: number; x?: number; y?: number; className?: string; look?: (m: any) => Look; lookKey?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const id = requestAnimationFrame(() => { const c = ref.current?.getContext('2d'); if (c) drawField(c, 320, { config, models, look, x, y, um }) }); return () => cancelAnimationFrame(id) }, [config, models, um, x, y, lookKey])
  return <canvas ref={ref} width={320} height={320} aria-hidden className={`object-cover ${className}`} />
}
/** Field width that suits a specimen in a small picture. */
export const pictureField = (c: FieldConfig) => (c.kind === 'tissue' ? 420 : c.kind === 'bacteria' ? 34 : c.kind === 'blood' ? 72 : c.organism === 'giardia-lamblia' || c.organism === 'candida-albicans' || c.organism === 'trichomonas-vaginalis' ? 70 : 240)
