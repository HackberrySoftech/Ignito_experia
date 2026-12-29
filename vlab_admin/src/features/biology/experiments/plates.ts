/** Paints culture plates: agar, streak pattern, colonies, haemolysis and antibiotic zones. Used on the 3D dish and in small pictures. */
import * as culture from '@biology/engines/cultureEngine.js'
import * as lab from '@biology/engines/diagnosticEngine.js'
import { seeded } from '../scene/parts'

export type Medium = keyof typeof culture.MEDIA
interface Spot { x: number; y: number; k: number; a: number }
/** Four streaks: dense growth first, single colonies in the last one. Positions are in dish radii. */
const SPOTS: Spot[] = (() => {
  const r = seeded(77), out: Spot[] = []
  const line = (x0: number, y0: number, x1: number, y1: number, n: number, j: number) => { for (let i = 0; i < n; i++) { const t = (i + r() * 0.8) / n; out.push({ x: x0 + (x1 - x0) * t + (r() - 0.5) * j, y: y0 + (y1 - y0) * t + (r() - 0.5) * j, k: 0.75 + r() * 0.5, a: r() * 6.28 }) } }
  for (let i = 0; i < 9; i++) line(-0.62 + i * 0.045, -0.62 + i * 0.075 * -1 + 0.05, -0.05 + i * 0.055, -0.78 + i * 0.03 + 0.35, 26, 0.02)
  for (let i = 0; i < 5; i++) line(0.18 + i * 0.075, -0.6 + i * 0.05, 0.62 + i * 0.025, -0.02 + i * 0.02, 13, 0.02)
  for (let i = 0; i < 4; i++) line(0.7 - i * 0.05, 0.1 + i * 0.1, 0.15 - i * 0.03, 0.52 + i * 0.07, 6, 0.05)
  line(-0.02, 0.62, -0.6, 0.3, 4, 0.08); line(-0.1, 0.35, -0.62, 0.02, 4, 0.1)
  return out.filter((s) => Math.hypot(s.x, s.y) < 0.9)
})()
/** A colony that stands alone, for the magnifier. */
export const SINGLE = SPOTS[SPOTS.length - 2]
const mix = (a: string, b: string, t: number) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})` }

function colony(c: CanvasRenderingContext2D, x: number, y: number, r: number, form: string, color: string, a: number) {
  if (r < 0.3) return
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r)
  g.addColorStop(0, mix(color, '#ffffff', 0.55)); g.addColorStop(0.45, color); g.addColorStop(1, mix(color, '#2a2018', 0.28)); c.fillStyle = g
  c.beginPath()
  if (form === 'spreading' || form === 'star') { const n = form === 'star' ? 11 : 9, d = form === 'star' ? 0.28 : 0.18; for (let i = 0; i <= 72; i++) { const t = (i / 72) * 6.283, k = r * (1 - d / 2 + (d / 2) * Math.sin(t * n + a) + 0.08 * Math.sin(t * 3 + a * 2)); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * k, y + Math.sin(t) * k) } } else c.arc(x, y, r, 0, 6.3)
  if (form === 'fuzzy') {
    c.fillStyle = 'rgba(245,243,232,.9)'; c.fill()
    const q = seeded(Math.round(a * 1000) + 3), n = Math.min(900, Math.round(r * r * 0.35) + 60)
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = Math.max(0.5, r * 0.012); for (let i = 0; i < 90; i++) { const t = q() * 6.283; c.beginPath(); c.moveTo(x + Math.cos(t) * r * 0.85, y + Math.sin(t) * r * 0.85); c.lineTo(x + Math.cos(t) * r * (1.02 + q() * 0.12), y + Math.sin(t) * r * (1.02 + q() * 0.12)); c.stroke() }
    c.fillStyle = color; for (let i = 0; i < n; i++) { const t = q() * 6.283, d = Math.sqrt(q()) * r * 0.86; c.beginPath(); c.arc(x + Math.cos(t) * d, y + Math.sin(t) * d, Math.max(0.6, r * 0.022), 0, 6.3); c.fill() }
    return
  }
  c.fill()
  if (form === 'dimpled') { const d = c.createRadialGradient(x, y, 0, x, y, r * 0.55); d.addColorStop(0, mix(color, '#2a2018', 0.4)); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.beginPath(); c.arc(x, y, r * 0.55, 0, 6.3); c.fill() }
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.38, r * 0.22, r * 0.12, -0.6, 0, 6.3); c.fill()
}
export interface PlateState { medium: string; isolate: string | null; streaked: boolean; growth: number }
/** `zoom` above 1 shows the area round one colony. */
export function paintPlate(c: CanvasRenderingContext2D, s: number, { medium, isolate, streaked, growth }: PlateState, zoom = 1) {
  const m = culture.MEDIA[medium as Medium], col = isolate ? culture.colony(isolate, medium) : null, R = (s / 2) * zoom, cx = zoom > 1 ? s / 2 - SINGLE.x * R : s / 2, cy = zoom > 1 ? s / 2 - SINGLE.y * R : s / 2, mm = R / 45
  const turned = col?.zone && ['mannitol', 'macconkey'].includes(medium) ? growth * 0.85 : 0
  const base = turned ? mix(m.color, col!.zone!, turned) : m.color
  const g = c.createRadialGradient(s * 0.42, s * 0.36, s * 0.05, s / 2, s / 2, s * 0.75); g.addColorStop(0, base.startsWith('rgb') ? base : mix(base, '#ffffff', 0.12)); g.addColorStop(1, base); c.fillStyle = g; c.fillRect(0, 0, s, s)
  if (!streaked) return
  if (growth < 0.05) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = Math.max(1, 0.5 * mm); SPOTS.forEach((p, i) => { const n = SPOTS[i + 1]; if (n && Math.hypot(n.x - p.x, n.y - p.y) < 0.12) { c.beginPath(); c.moveTo(cx + p.x * R, cy + p.y * R); c.lineTo(cx + n.x * R, cy + n.y * R); c.stroke() } }); return }
  if (!col) return
  const list = col.form === 'fuzzy' ? [SPOTS[90], SPOTS[260], SPOTS[SPOTS.length - 6], SINGLE] : SPOTS, r = (col.size / 2) * mm * growth
  if (col.zone && !turned) for (const p of list) { const x = cx + p.x * R, y = cy + p.y * R, z = r * p.k + (medium === 'blood' ? 1.9 : 1.2) * mm * growth, h = c.createRadialGradient(x, y, r * 0.6, x, y, z); h.addColorStop(0, col.zone); h.addColorStop(0.75, col.zone); h.addColorStop(1, `${col.zone}00`); c.fillStyle = h; c.beginPath(); c.arc(x, y, z, 0, 6.3); c.fill() }
  for (const p of list) colony(c, cx + p.x * R, cy + p.y * R, r * p.k, col.form, col.color, p.a)
}

/** Places of the six discs on a 150 mm plate, in dish radii. */
export const DRUGS = Object.keys(lab.ANTIBIOTICS) as (keyof typeof lab.ANTIBIOTICS)[]
export const discAt = (i: number): [number, number] => { const a = -Math.PI / 2 + (i / 6) * Math.PI * 2; return [Math.cos(a) * 0.6, Math.sin(a) * 0.6] }
export const PLATE_MM = 75
export function paintAst(c: CanvasRenderingContext2D, s: number, { strain, inoculum, depth, discs, hours, measured, chosen }: { strain: string; inoculum: number; depth: number; discs: string[]; hours: number; measured: Record<string, number>; chosen?: string | null }) {
  const R = s / 2, f = Math.max(0, Math.min(1, (hours - 4) / 12)), r = seeded(9)
  c.fillStyle = '#efe0b4'; c.fillRect(0, 0, s, s)
  // Confluent lawn: fine pale speckle that gets denser during incubation.
  c.fillStyle = `rgba(246,243,226,${0.9 * f})`; c.fillRect(0, 0, s, s)
  if (f > 0) for (let i = 0; i < 9000 * Math.min(1.6, 0.6 + inoculum * 0.4); i++) { c.fillStyle = i % 3 ? `rgba(214,205,170,${0.5 * f})` : `rgba(255,255,250,${0.8 * f})`; c.fillRect(r() * s, r() * s, 2, 2) }
  discs.forEach((d) => {
    const i = DRUGS.indexOf(d as (typeof DRUGS)[number]), [x, y] = discAt(i).map((v) => R + v * R), mm = lab.zone(strain as keyof typeof lab.STRAINS, d as (typeof DRUGS)[number], { inoculum, depth }), zr = (mm / 2 / PLATE_MM) * R
    if (mm > lab.DISC) { const g = c.createRadialGradient(x, y, zr * 0.86, x, y, zr * 1.03); g.addColorStop(0, `rgba(232,214,163,${f})`); g.addColorStop(1, 'rgba(232,214,163,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, zr * 1.03, 0, 6.3); c.fill() }
    const dr = (lab.DISC / 2 / PLATE_MM) * R * 1.15
    c.shadowColor = 'rgba(60,40,10,.45)'; c.shadowBlur = 5; c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y, dr, 0, 6.3); c.fill(); c.shadowBlur = 0
    c.fillStyle = '#1e293b'; c.font = `700 ${Math.round(dr * 0.86)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lab.ANTIBIOTICS[d as (typeof DRUGS)[number]].code, x, y)
    if (measured[d] && f >= 1) {
      c.strokeStyle = chosen === d ? '#0f766e' : 'rgba(15,118,110,.55)'; c.lineWidth = s / 340; c.beginPath(); c.moveTo(x - zr, y + dr * 1.5); c.lineTo(x + zr, y + dr * 1.5); c.stroke()
      for (const e of [-1, 1]) { c.beginPath(); c.moveTo(x + e * zr, y + dr * 1.05); c.lineTo(x + e * zr, y + dr * 1.95); c.stroke() }
      c.fillStyle = '#0f4f4a'; c.font = `600 ${Math.round(dr * 0.95)}px sans-serif`; c.fillText(`${measured[d]} mm`, x, y + dr * 2.6)
    }
  })
}
