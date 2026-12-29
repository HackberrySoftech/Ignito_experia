/**
 * What the eyepiece shows. Every specimen is drawn in micrometres from repeatable random numbers, so an object stays in
 * the same place at every magnification and really gets larger. The pattern repeats after 1000 µm. All fields are synthetic.
 */
import * as blood from '@biology/engines/bloodCellEngine.js'
import * as staining from '@biology/engines/stainingEngine.js'

type Ctx = CanvasRenderingContext2D
export interface FieldConfig { kind: string; organism?: string; stain?: string; pus?: number; smear?: string; platelets?: number; parasite?: string; tissue?: string; pattern?: string; mix?: string[] }
export interface Hit { x: number; y: number; r: number; name: string; text: string }
export interface Look { cell: string; edge: string; spore: string | null; capsule: string | null; background: string }
export type ModelOf = (slug: string) => any
export interface Options { config: FieldConfig; models: ModelOf; /** Overrides the stain of a finished slide, for the staining laboratory. */ look?: (model: any) => Look }
interface Win { x0: number; y0: number; x1: number; y1: number; s: number }
type Hits = Hit[] | null

const P = 1000, TAU = Math.PI * 2
const rnd = (i: number, j: number, k: number) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296 }
/** Calls `f` for each grid square in view. `r(k)` gives the k-th random number of that square. */
function each(w: Win, gx: number, gy: number, seed: number, f: (x: number, y: number, r: (k: number) => number, i: number, j: number) => void, pad = 1) {
  const nx = Math.round(P / gx), ny = Math.round(P / gy)
  for (let j = Math.floor(w.y0 / gy) - pad; j <= Math.ceil(w.y1 / gy) + pad; j++) for (let i = Math.floor(w.x0 / gx) - pad; i <= Math.ceil(w.x1 / gx) + pad; i++) {
    const a = ((i % nx) + nx) % nx, b = ((j % ny) + ny) % ny
    f(i * gx, j * gy, (k) => rnd(a + seed * 131, b, k + seed), i, j)
  }
}
const dot = (c: Ctx, x: number, y: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill() }
const oval = (c: Ctx, x: number, y: number, a: number, b: number, rot: number, color: string) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill() }
/** Closed wavy outline. */
function blob(c: Ctx, x: number, y: number, r: number, wave: number, r0: number, n = 9, ry = r) {
  c.beginPath()
  const p = Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU, q = 1 + wave * (rnd(k, Math.round(r0 * 9973), 7) * 2 - 1); return [x + Math.cos(a) * r * q, y + Math.sin(a) * ry * q] })
  c.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2)
  p.forEach((a, k) => { const b = p[(k + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) })
  c.closePath()
}
const add = (h: Hits, x: number, y: number, r: number, name: string, text: string) => h?.push({ x, y, r, name, text })
const put = (c: Ctx, x: number, y: number, rot: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(rot); f(); c.restore() }

// ---- Blood ----
const RBC_TEXT: Record<string, [string, string]> = { disc: ['Red blood cell', 'Pale centre about one third of the width. No nucleus.'], hypochromic: ['Hypochromic red cell', 'Wide pale centre: little haemoglobin.'], micro: ['Microcyte', 'Smaller than the nucleus of a small lymphocyte.'], ellipse: ['Elliptocyte', 'Long, oval or pencil-shaped red cell.'], macro: ['Macrocyte', 'Large oval red cell, often with little pallor.'], sickle: ['Sickle cell', 'Crescent with two pointed ends.'], target: ['Target cell', 'Dark spot in the middle of the pale centre.'], poly: ['Polychromatic red cell', 'Young, larger, blue-grey red cell.'] }
export function drawRbc(c: Ctx, x: number, y: number, kind: string, r0: number, fine: boolean) {
  const r = { micro: 2.9, macro: 4.7, poly: 4.3, hypochromic: 3.6 }[kind] ?? 3.75, rim = kind === 'poly' ? '#b79ab6' : kind === 'hypochromic' ? '#e2a29b' : '#d9827c', mid = kind === 'poly' ? '#c9b0c6' : '#f6dcd5'
  if (!fine) { oval(c, x, y, kind === 'sickle' ? r * 1.2 : r, kind === 'sickle' ? r * 0.35 : kind === 'ellipse' ? r * 0.5 : r, r0 * 6, kind === 'hypochromic' ? '#efc6bf' : rim); return }
  put(c, x, y, r0 * 6.28, () => {
    if (kind === 'sickle') { c.fillStyle = '#cf6f6d'; c.beginPath(); c.moveTo(-5.4, 1.1); c.quadraticCurveTo(0, -3.9, 5.4, 1.1); c.quadraticCurveTo(0, -0.3, -5.4, 1.1); c.fill(); return }
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r), wide = kind === 'hypochromic' ? 0.62 : kind === 'macro' ? 0.16 : 0.26
    if (kind === 'target') { g.addColorStop(0, '#cf7470'); g.addColorStop(0.24, '#d9827c'); g.addColorStop(0.4, mid); g.addColorStop(0.62, mid); g.addColorStop(0.78, rim) } else { g.addColorStop(0, mid); g.addColorStop(wide, mid); g.addColorStop(Math.min(0.85, wide + 0.32), rim) }
    g.addColorStop(1, kind === 'hypochromic' ? '#d98f88' : '#c9696a')
    if (kind === 'ellipse') c.scale(1.35, 0.55); else if (kind === 'macro') c.scale(1.08, 0.93)
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill()
  })
}
const WBC_TEXT: Record<string, [string, string]> = { neutrophil: ['Neutrophil', 'Nucleus with three to five lobes and fine pale granules.'], lymphocyte: ['Lymphocyte', 'Round dark nucleus with a thin blue rim.'], monocyte: ['Monocyte', 'Largest cell. Kidney-shaped nucleus and grey-blue cytoplasm.'], eosinophil: ['Eosinophil', 'Two lobes and large orange granules.'], basophil: ['Basophil', 'Large dark granules that hide the nucleus.'] }
export const WBC_R: Record<string, number> = { neutrophil: 6.4, lymphocyte: 4.6, monocyte: 8.2, eosinophil: 6.8, basophil: 6.2 }
/** White cell drawn at the origin, in µm. `lobes` raises the number of nuclear lobes. */
export function drawWbc(c: Ctx, type: string, seed: number, fine = true, lobes = 0) {
  const r = WBC_R[type], q = (k: number) => rnd(Math.round(seed * 9999), k, 3), N = '#5b3a92', dark = '#472a7c'
  blob(c, 0, 0, r, 0.05, seed, 12); c.fillStyle = { neutrophil: '#f3dfe0', lymphocyte: '#a9c0e6', monocyte: '#c3c9dd', eosinophil: '#f6dccd', basophil: '#ddd3ea' }[type]!; c.fill(); c.lineWidth = 0.15; c.strokeStyle = '#a996bd'; c.stroke()
  const grains = (n: number, size: number, color: string) => { for (let k = 0; k < n; k++) { const a = q(k) * TAU, d = Math.sqrt(q(k + 400)) * r * 0.9; dot(c, Math.cos(a) * d, Math.sin(a) * d, size, color) } }
  if (type === 'lymphocyte') { blob(c, 0.35, -0.2, r * 0.8, 0.05, seed + 1, 10); c.fillStyle = N; c.fill(); if (fine) for (let k = 0; k < 14; k++) dot(c, (q(k) - 0.5) * r, (q(k + 40) - 0.5) * r, 0.42, dark); return }
  if (type === 'monocyte') { c.fillStyle = '#7f68b4'; c.beginPath(); c.moveTo(-r * 0.62, -r * 0.1); c.bezierCurveTo(-r * 0.55, -r * 0.85, r * 0.6, -r * 0.85, r * 0.62, 0); c.bezierCurveTo(r * 0.62, r * 0.6, r * 0.2, r * 0.55, r * 0.15, r * 0.12); c.bezierCurveTo(r * 0.05, -r * 0.12, -r * 0.2, 0, -r * 0.25, r * 0.25); c.bezierCurveTo(-r * 0.35, r * 0.5, -r * 0.65, r * 0.35, -r * 0.62, -r * 0.1); c.fill(); if (fine) { grains(26, 0.14, '#9b8fb9'); for (let k = 0; k < 4; k++) dot(c, r * (0.1 + 0.6 * q(k)), r * (0.4 + 0.35 * q(k + 9)), 0.45, '#eef0f7') } return }
  const n = lobes || (type === 'neutrophil' ? 3 + Math.floor(q(1) * 2.2) : 2), pts = Array.from({ length: n }, (_, k) => { const a = q(2) * TAU + (k - (n - 1) / 2) * (type === 'neutrophil' ? (n > 4 ? 1.02 : 1.2) : 2.2); return [Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42] })
  if (type === 'eosinophil' && fine) grains(120, 0.52, '#e8803f')
  c.strokeStyle = N; c.lineWidth = 0.7; c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke()
  pts.forEach((p, k) => { blob(c, p[0], p[1], r * (n > 4 ? 0.21 : n > 2 ? 0.26 : 0.35), 0.16, seed + k, 8); c.fillStyle = N; c.fill(); if (fine) dot(c, p[0] + 0.3, p[1] - 0.2, r * 0.1, dark) })
  if (fine && type === 'neutrophil') grains(90, 0.13, '#cf9aa8')
  if (type === 'basophil') grains(70, 0.6, '#33226b')
}
function platelet(c: Ctx, x: number, y: number, r: (k: number) => number, fine: boolean) { blob(c, x, y, 1.1 + r(5) * 0.6, 0.2, r(6), 7); c.fillStyle = '#b59ccb'; c.fill(); if (fine) for (let k = 0; k < 6; k++) dot(c, x + (r(10 + k) - 0.5) * 1.5, y + (r(20 + k) - 0.5) * 1.5, 0.22, '#7a4f9e') }
function paintBlood(c: Ctx, w: Win, o: FieldConfig, h: Hits) {
  const id = (o.smear && o.smear in blood.SMEARS ? o.smear : 'normal') as keyof typeof blood.SMEARS, sm = blood.SMEARS[id], fine = w.s > 2.4, lobes = id === 'megaloblastic' ? 6 : 0
  c.fillStyle = '#fbf6f3'; c.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0)
  const G = sm.wbc > 12 ? 40 : sm.wbc < 5 ? 62.5 : 50, whites: { x: number; y: number; type: string; r: number; seed: number }[] = []
  each(w, G, G, 11, (x, y, r, i, j) => { if (r(0) > 0.75) return; const n = P / G, type = blood.cellAt(id, ((((i % n) + n) % n) * 31 + (((j % n) + n) % n) * 7) % 997); whites.push({ x: x + G / 2 + (r(1) - 0.5) * G * 0.5, y: y + G / 2 + (r(2) - 0.5) * G * 0.5, type, r: WBC_R[type], seed: r(3) }) })
  const g = 1000 / 118
  each(w, g, g, 1, (x, y, r) => {
    if (r(0) < (sm.hb < 10 ? 0.3 : 0.14)) return
    const px = x + r(1) * g * 0.7, py = y + r(2) * g * 0.7
    for (const q of whites) if (Math.abs(q.x - px) < q.r + 4 && Math.hypot(q.x - px, q.y - py) < q.r + 3.4) return
    let k = r(3), kind = 'disc'
    for (const [name, share] of sm.rbc as [string, number][]) { if (k < share) { kind = name; break } k -= share }
    drawRbc(c, px, py, kind, r(4), fine)
    if (o.parasite === 'plasmodium-falciparum' && r(7) < 0.14) {
      if (r(8) < 0.12) { c.fillStyle = '#7a5bb0'; c.beginPath(); c.moveTo(px - 5, py + 1.4); c.quadraticCurveTo(px, py - 4.6, px + 5, py + 1.4); c.quadraticCurveTo(px, py - 0.4, px - 5, py + 1.4); c.fill(); dot(c, px, py - 0.9, 0.9, '#4a2a66'); add(h, px, py, 5, 'Plasmodium falciparum gametocyte', 'Banana-shaped sexual stage.') }
      else { c.strokeStyle = '#4a62b8'; c.lineWidth = 0.34; const rx = px + (r(9) - 0.5) * 2.6, ry = py + (r(10) - 0.5) * 2.6; c.beginPath(); c.arc(rx, ry, 0.95, 0.4, TAU); c.stroke(); dot(c, rx + 0.95, ry, 0.38, '#b0234e'); if (r(11) < 0.4) dot(c, rx - 0.3, ry - 0.95, 0.34, '#b0234e'); add(h, px, py, 3.6, 'Red cell with malaria ring', 'Thin blue ring with a red dot: young Plasmodium falciparum.') }
    } else add(h, px, py, 3.6, ...RBC_TEXT[kind])
  })
  each(w, 25, 25, 5, (x, y, r) => { const n = (sm.plt / 260) * (o.platelets ?? 1) * 0.42; for (let k = 0; k < Math.ceil(n); k++) { if (r(30 + k) > n / Math.ceil(n)) continue; const px = x + r(40 + k) * 25, py = y + r(50 + k) * 25; platelet(c, px, py, (m) => r(m + k * 60), fine); add(h, px, py, 1.7, 'Platelet', 'Small purple disc, 2 to 3 µm, without a nucleus.') } })
  for (const q of whites) { put(c, q.x, q.y, q.seed * 6, () => drawWbc(c, q.type, q.seed, fine, q.type === 'neutrophil' ? lobes : 0)); add(h, q.x, q.y, q.r, WBC_TEXT[q.type][0], lobes && q.type === 'neutrophil' ? 'Nucleus with six or more lobes: typical of B12 or folate deficiency.' : WBC_TEXT[q.type][1]) }
}

// ---- Bacteria ----
/** Real width and length in µm. */
const sizeOf = (m: any) => { const d = m.form === 'coccus' ? 0.9 : m.form === 'helix' ? Math.max(0.24, m.r * 1.9) : m.form === 'filament' ? 0.8 : Math.max(0.35, m.r * 1.9); return { d, l: m.form === 'helix' ? 5 + m.len * (m.turns > 3 ? 3.4 : 0) - (m.turns > 3 ? 0 : 2.2) : m.len * 1.75 } }
function cell(c: Ctx, m: any, look: Look, fine: boolean, seed: number) {
  const { d, l } = sizeOf(m), r = d / 2
  const body = (grow: number, color: string) => {
    c.fillStyle = color; c.strokeStyle = color; c.lineCap = 'round'; c.lineJoin = 'round'
    if (m.form === 'coccus') { c.beginPath(); if (m.lancet) { c.moveTo(-r * 0.8 - grow, 0); c.quadraticCurveTo(-r * 0.3, -r - grow, r * 1.15 + grow, 0); c.quadraticCurveTo(-r * 0.3, r + grow, -r * 0.8 - grow, 0) } else if (m.bean) c.ellipse(0, 0, r * 0.72 + grow, r * 1.12 + grow, 0, 0, TAU); else c.ellipse(0, 0, r * (m.stretch ?? 1) + grow, r + grow, 0, 0, TAU); c.fill(); return }
    c.lineWidth = d + grow * 2; c.beginPath()
    if (m.form === 'comma') { c.moveTo(-l / 2, l * 0.13); c.quadraticCurveTo(0, -l * 0.3, l / 2, l * 0.13) }
    else if (m.form === 'helix') { const n = m.turns * 12, amp = Math.max(0.28, m.amp * 1.7); for (let k = 0; k <= n; k++) { const x = -l / 2 + (k / n) * l, y = Math.sin((k / 12) * TAU) * amp; if (k) c.lineTo(x, y); else c.moveTo(x, y) } }
    else if (m.bend) { c.moveTo(-l / 2, 0); c.quadraticCurveTo(0, -l * m.bend, l / 2, 0) }
    else { const cap = m.square ? r * 0.3 : r; if (m.square) c.lineCap = 'butt'; c.moveTo(-l / 2 + cap - r * 0.4, 0); c.lineTo(l / 2 - cap + r * 0.4, 0) }
    c.stroke()
    if (m.club) { dot(c, l / 2, 0, r * 1.35 + grow, color) }
  }
  if (look.capsule) body(d * (0.35 + (m.capsule ?? 0.2) * 2.4), look.capsule)
  if (fine && look.edge !== look.cell) body(0.09, look.edge)
  body(0, look.cell)
  if (m.granules && fine && m.form === 'rod') for (const k of [-0.32, 0.05, 0.4]) dot(c, k * l, 0, r * 0.45, 'rgba(60,20,70,.45)')
  if (m.spore && look.spore && seed < 0.75) { const sx = m.spore === 'terminal' ? l * 0.55 : m.spore === 'subterminal' ? l * 0.27 : 0, k = Math.max(0.85, m.sporeBulge || 0.85); oval(c, sx, 0, r * 1.25 * Math.min(k, 1.35), r * 0.85 * k, 0, look.spore) }
}
/** Positions of the cells of one group, in µm. */
function group(m: any, r: (k: number) => number): [number, number, number][] {
  const { d, l } = sizeOf(m), n = m.count ?? 1
  switch (m.arrangement) {
    case 'cluster': return Array.from({ length: 5 + Math.floor(r(20) * 13) }, (_, k) => { const a = k * 2.4 + r(21), q = d * 0.52 * Math.sqrt(k) * 1.02; return [Math.cos(a) * q, Math.sin(a) * q, 0] })
    case 'chain': { const out: [number, number, number][] = [], step = m.form === 'coccus' ? d * 0.95 * (m.stretch ?? 1) : l + d * 0.25, len = m.form === 'coccus' ? Math.max(2, Math.round(n * (0.6 + r(22) * 0.8))) : Math.round(2 + r(22) * 3); let x = 0, y = 0, a = 0; for (let k = 0; k < len; k++) { out.push([x, y, a]); a += (r(23 + k) - 0.5) * (m.form === 'coccus' ? 0.9 : 0.35); x += Math.cos(a) * step; y += Math.sin(a) * step } return out }
    case 'pair': return m.lancet ? [[-d * 0.6, 0, Math.PI], [d * 0.6, 0, 0]] : m.bean ? [[-d * 0.42, 0, 0], [d * 0.42, 0, Math.PI]] : [[-d * 0.5, 0, 0], [d * 0.5, 0, 0]]
    case 'palisade': return [[0, 0, 0], [0.2, d * 1.4, 0.1], [-0.2, d * 2.8, -0.05], [l * 0.6, -l * 0.35, -1]]
    case 'cord': return r(20) < 0.6 ? [[0, 0, 0]] : [[0, 0, 0], [l * 0.5, d * 1.3, 0.08], [l * 0.9, -d * 0.6, -0.06]]
    case 'scatter': return [[0, 0, 0], [l * 1.6, l, 1.2]]
    default: return r(20) < 0.25 && m.form === 'rod' ? [[-l * 0.55, 0, 0], [l * 0.6, 0.1, 0.15]] : [[0, 0, 0]]
  }
}
const SHAPE: Record<string, string> = { coccus: 'Coccus', rod: 'Rod (bacillus)', comma: 'Comma-shaped rod (vibrio)', helix: 'Spiral form', filament: 'Filament' }
const ARRANGED: Record<string, string> = { cluster: 'in clusters', chain: 'in chains', pair: 'in pairs', palisade: 'side by side', cord: 'in cords', scatter: 'scattered', single: 'single or in pairs' }
export const finalLook = (method: string, model: any): Look => staining.appearance(method, staining.stages(method).length - 1, staining.stainTraits(model)) as Look
function paintBacteria(c: Ctx, w: Win, o: Options, h: Hits) {
  const f = o.config, slugs = f.mix ?? [f.organism!], models = slugs.map(o.models).map((m) => m?.metadata ?? m), looks = models.map((m) => m && (o.look?.(m) ?? finalLook(f.stain ?? 'gram', m))), fine = w.s > 3
  const back = looks.find(Boolean)
  if (!back) return
  c.fillStyle = back.background; c.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0)
  // Faint protein film, so that focus can be judged on an empty field too.
  each(w, 50, 50, 3, (x, y, r) => { blob(c, x + r(0) * 50, y + r(1) * 50, 6 + r(2) * 14, 0.4, r(3)); c.fillStyle = back.background === '#24282e' ? 'rgba(255,255,255,.03)' : 'rgba(120,90,110,.035)'; c.fill() })
  if (f.pus) each(w, 31.25, 31.25, 17, (x, y, r) => { if (r(0) > 0.6) return; const px = x + r(1) * 31, py = y + r(2) * 31, k = 1.05; put(c, px, py, r(3) * 6, () => { c.scale(k, k); blob(c, 0, 0, 6.2, 0.09, r(4), 11); c.fillStyle = 'rgba(238,170,186,.62)'; c.fill(); const n = 3 + Math.floor(r(5) * 2); for (let q = 0; q < n; q++) { const a = q * 1.25 + r(6) * 6; blob(c, Math.cos(a) * 2.5, Math.sin(a) * 2.5, 1.75, 0.15, r(7) + q); c.fillStyle = '#cf5878'; c.fill() } }); add(h, px, py, 5.6, 'Neutrophil (pus cell)', 'Pink cell with a lobed nucleus. It shows inflammation.') })
  const g = 12.5, dense = f.mix ? 0.7 : 0.5
  each(w, g, g, 23, (x, y, r) => {
    if (r(0) > dense) return
    const k = Math.floor(r(9) * models.length), m = models[k], look = looks[k]
    if (!m || !look) return
    const px = x + r(1) * g, py = y + r(2) * g, rot = r(3) * TAU, { d, l } = sizeOf(m)
    if (w.s < 1.3) { const all = group(m, r); c.fillStyle = look.capsule && back.background === '#24282e' ? look.capsule : look.cell; for (const [a, b] of all) c.fillRect(px + a - d / 2, py + b - d / 2, Math.max(d, 0.7 / w.s), Math.max(d, 0.7 / w.s)) }
    else put(c, px, py, rot, () => { for (const [a, b, t] of group(m, r)) put(c, a, b, t, () => cell(c, m, look, fine, r(30 + Math.round(a * 7)))) })
    add(h, px, py, Math.max(1.4, m.form === 'coccus' ? d * 2 : l * 0.55), `${SHAPE[m.form] ?? 'Cell'}, ${ARRANGED[m.arrangement] ?? 'single'}`, o.models(slugs[k])?.scientificName ?? '')
  })
}

// ---- Fungi and parasites ----
const BLUE = '#4a7fc0'
const hypha = (c: Ctx, x: number, y: number, a: number, len: number, width: number, color: string, septa = 0) => {
  const pts = Array.from({ length: 9 }, (_, k) => { const t = k / 8 - 0.5; return [x + Math.cos(a) * len * t - Math.sin(a) * Math.sin(t * 5 + a) * len * 0.06, y + Math.sin(a) * len * t + Math.cos(a) * Math.sin(t * 5 + a) * len * 0.06] })
  const line = () => { c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))) }
  c.lineCap = 'round'; c.lineJoin = 'round'; line(); c.lineWidth = width; c.strokeStyle = color; c.stroke(); line(); c.lineWidth = width * 0.62; c.strokeStyle = 'rgba(255,255,255,.4)'; c.stroke()
  if (septa) { c.lineWidth = width * 0.16; c.strokeStyle = color; for (let k = 1; k < 8; k++) { const [q, z] = [pts[k], pts[k - 1]], n = Math.atan2(q[1] - z[1], q[0] - z[0]) + Math.PI / 2; c.beginPath(); c.moveTo(q[0] - Math.cos(n) * width / 2, q[1] - Math.sin(n) * width / 2); c.lineTo(q[0] + Math.cos(n) * width / 2, q[1] + Math.sin(n) * width / 2); c.stroke() } }
}
function paintFungus(c: Ctx, w: Win, slug: string, h: Hits) {
  const fill = (color: string) => { c.fillStyle = color; c.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0) }
  if (slug === 'candida-albicans') {
    fill('#f7f3f4')
    each(w, 25, 25, 31, (x, y, r) => { if (r(0) > 0.62) return; const px = x + r(1) * 25, py = y + r(2) * 25, a = r(3) * TAU
      if (r(4) < 0.24) { let q = a, X = px, Y = py; for (let k = 0; k < 5; k++) { oval(c, X, Y, 5.4, 1.7, q, '#6a3c9c'); oval(c, X, Y, 4, 0.9, q, '#8d62ba'); X += Math.cos(q) * 10; Y += Math.sin(q) * 10; q += (r(10 + k) - 0.5) * 0.7 } add(h, px + Math.cos(a) * 15, py + Math.sin(a) * 15, 9, 'Pseudohypha', 'Long buds that stay joined, with narrow waists.') }
      else { oval(c, px, py, 2.6, 2, a, '#5f3392'); oval(c, px - 0.3, py - 0.3, 1.5, 1.1, a, '#8a5fb8'); if (r(5) < 0.55) { oval(c, px + Math.cos(a) * 3.3, py + Math.sin(a) * 3.3, 1.35, 1.1, a, '#6a3c9c'); add(h, px, py, 3.4, 'Budding yeast', 'Oval cell with a small bud.') } else add(h, px, py, 3, 'Yeast cell', 'Oval cell, 3 to 6 µm.') } })
  } else if (slug === 'cryptococcus-neoformans') {
    fill('#2a2d33')
    each(w, 10, 10, 32, (x, y, r) => dot(c, x + r(0) * 10, y + r(1) * 10, 0.4 + r(2) * 0.6, 'rgba(0,0,0,.35)'))
    each(w, 50, 50, 33, (x, y, r) => { if (r(0) > 0.62) return; const px = x + 10 + r(1) * 30, py = y + 10 + r(2) * 30, k = 2.4 + r(3) * 1.3, cap = k * (2 + r(4) * 0.9); dot(c, px, py, cap, '#e4e6e2'); c.strokeStyle = '#77736a'; c.lineWidth = 0.4; dot(c, px, py, k, '#c9c3b2'); c.beginPath(); c.arc(px, py, k, 0, TAU); c.stroke(); dot(c, px + 0.6, py - 0.5, k * 0.35, '#a39c86'); if (r(5) < 0.4) { dot(c, px + k * 1.25, py, k * 0.5, '#c9c3b2'); c.beginPath(); c.arc(px + k * 1.25, py, k * 0.5, 0, TAU); c.stroke() } add(h, px, py, cap, 'Yeast with capsule', 'Ink cannot enter the thick sugar capsule, so it looks like a clear halo.') })
  } else {
    fill('#eef4f9')
    const wide = slug === 'rhizopus', thin = slug === 'dermatophytes' || slug === 'penicillium', width = wide ? 12 : thin ? 2.6 : 5
    each(w, 100, 100, 34, (x, y, r) => { const n = thin ? 3 : 2; for (let k = 0; k < n; k++) { const px = x + r(k) * 100, py = y + r(k + 5) * 100; hypha(c, px, py, r(k + 10) * 3.14, 130, width, BLUE, wide ? 0 : 1); add(h, px, py, width * 1.6, wide ? 'Wide hypha without septa' : 'Septate hypha', wide ? 'Ribbon-like, 10 to 15 µm wide.' : 'Cross walls divide the thread.') } }, 2)
    each(w, wide ? 250 : thin ? 100 : 200, wide ? 250 : thin ? 100 : 200, 35, (x, y, r) => {
      const G = wide ? 250 : thin ? 100 : 200, px = x + G * (0.3 + 0.4 * r(1)), py = y + G * (0.3 + 0.4 * r(2)), a = r(3) * TAU
      if (wide) { hypha(c, px + Math.cos(a) * 95, py + Math.sin(a) * 95, a, 110, 11, BLUE); const R = 38 + r(4) * 22; dot(c, px, py, R, '#4b443f'); if (w.s > 0.6) for (let k = 0; k < 160; k++) { const q = rnd(k, Math.round(r(5) * 999), 1) * TAU, z = Math.sqrt(rnd(k, Math.round(r(5) * 999), 2)) * R * 0.94; dot(c, px + Math.cos(q) * z, py + Math.sin(q) * z, 2.4, k % 3 ? '#2d2825' : '#6b625a') } add(h, px, py, R, 'Sporangium', 'Round sac full of dark spores at the end of a stalk.') }
      else if (slug === 'dermatophytes') { if (r(0) > 0.7) return; put(c, px, py, a, () => { c.fillStyle = '#8db4dc'; c.strokeStyle = '#2f62a0'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(0, -12, 26, 0); c.quadraticCurveTo(0, 12, -26, 0); c.fill(); c.stroke(); for (const q of [-15, -7.5, 0, 7.5, 15]) { const t = 5.8 * (1 - (q / 27) ** 2); c.beginPath(); c.moveTo(q, -t); c.lineTo(q, t); c.stroke() } }); add(h, px, py, 18, 'Macroconidium', 'Large spindle-shaped spore with cross walls.') }
      else if (slug === 'penicillium') { put(c, px, py, a, () => { hypha(c, -26, 0, 0, 50, 3, BLUE, 1); for (const q of [-0.5, 0, 0.5]) { hypha(c, 6 * Math.cos(q), 6 * Math.sin(q), q, 14, 2.4, BLUE); for (const z of [-0.22, 0, 0.22]) for (let k = 0; k < 8; k++) dot(c, Math.cos(q + z) * (15 + k * 2.9), Math.sin(q + z) * (15 + k * 2.9) + q * 4, 1.45, '#2f7d72') } }); add(h, px + Math.cos(a) * 22, py + Math.sin(a) * 22, 18, 'Brush-like conidiophore', 'Branches carry chains of round spores.') }
      else { put(c, px, py, a, () => { hypha(c, -72, 0, 0, 120, 8, BLUE); if (w.s > 0.5) for (let k = 0; k < 420; k++) { const q = (k / 420) * TAU * 13, z = 17 + (k % 13) * 2; dot(c, Math.cos(q) * z, Math.sin(q) * z, 1.9, k % 4 ? '#2a2522' : '#5a5049') } else dot(c, 0, 0, 42, '#2a2522'); dot(c, 0, 0, 16, '#c9d9ea') }); add(h, px, py, 42, 'Conidial head', 'Round vesicle covered with chains of black spores.') }
    })
  }
}
function paintParasite(c: Ctx, w: Win, slug: string, h: Hits) {
  const tail = (x: number, y: number, a: number, l: number, color: string, width = 0.35) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(x, y); for (let k = 1; k <= 12; k++) { const t = (k / 12) * l, q = Math.sin(k * 0.9) * l * 0.08; c.lineTo(x + Math.cos(a) * t - Math.sin(a) * q, y + Math.sin(a) * t + Math.cos(a) * q) } c.stroke() }
  if (slug === 'trypanosoma') {
    paintBlood(c, w, { kind: 'blood', smear: 'normal' }, h)
    each(w, 50, 50, 41, (x, y, r) => { if (r(0) > 0.6) return; const px = x + r(1) * 50, py = y + r(2) * 50; put(c, px, py, r(3) * TAU, () => { c.lineCap = 'round'; const line = (off: number, amp: number) => { c.beginPath(); for (let k = 0; k <= 24; k++) { const t = k / 24, X = -10 + t * 20, Y = Math.sin(t * 5.2) * 2.6 + off + Math.sin(t * 26) * amp; if (k) c.lineTo(X, Y); else c.moveTo(X, Y) } }; line(-1.2, 0.55); c.lineWidth = 1.1; c.strokeStyle = 'rgba(150,140,215,.8)'; c.stroke(); line(0, 0); c.lineWidth = 2; c.strokeStyle = '#6a62b8'; c.stroke(); line(-1.7, 0.6); c.lineWidth = 0.3; c.strokeStyle = '#8a2358'; c.stroke(); dot(c, 0.5, 1.4, 1.15, '#8a2358'); dot(c, -9.6, 0, 0.5, '#6a1744'); tail(10, Math.sin(5.2) * 2.6, -0.3, 7, '#8a2358', 0.3) }); add(h, px, py, 9, 'Trypanosome', 'Curved cell with a wavy membrane, a central nucleus and a dot-like kinetoplast.') })
    return
  }
  c.fillStyle = '#eef0e6'; c.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0)
  each(w, 25, 25, 42, (x, y, r) => { for (let k = 0; k < 3; k++) { blob(c, x + r(k) * 25, y + r(k + 4) * 25, 0.6 + r(k + 8) * 1.6, 0.4, r(k + 12), 6); c.fillStyle = `rgba(150,140,95,${0.12 + r(k + 16) * 0.2})`; c.fill() } })
  const spot = (g: number, share: number, r0: number, name: string, text: string, f: (r: (k: number) => number) => void) => each(w, g, g, 43, (x, y, r) => { if (r(0) > share) return; const px = x + g * (0.25 + r(1) * 0.5), py = y + g * (0.25 + r(2) * 0.5); put(c, px, py, r(3) * TAU, () => f(r)); add(h, px, py, r0, name, text) })
  if (slug === 'entamoeba-histolytica') spot(50, 0.6, 12, 'Amoeba trophozoite', 'One round nucleus with a fine central dot. Red cells have been swallowed.', (r) => { blob(c, 0, 0, 13, 0.28, r(4), 9); c.fillStyle = '#c3cfc6'; c.fill(); c.strokeStyle = '#6d857e'; c.lineWidth = 0.4; c.stroke(); blob(c, -1, 0, 9.6, 0.2, r(5), 9); c.fillStyle = '#9fb4ab'; c.fill(); dot(c, 3, -2.5, 2.9, '#dbe4de'); c.strokeStyle = '#2c4650'; c.lineWidth = 0.55; c.beginPath(); c.arc(3, -2.5, 2.9, 0, TAU); c.stroke(); dot(c, 3, -2.5, 0.6, '#1e2f38'); for (const [a, b] of [[-4, 2], [-1, 5], [-5.5, -3.5]]) dot(c, a, b, 1.9, '#bf5a50') })
  else if (slug === 'giardia-lamblia') spot(25, 0.55, 7, 'Giardia trophozoite', 'Pear shape with two nuclei and paired flagella: it looks like a face.', () => { for (const s of [1, -1]) { tail(s * 3.6, -1, s > 0 ? 0.2 : 2.94, 6, '#4a6a80'); tail(s * 2.6, 3, s > 0 ? 0.9 : 2.24, 6, '#4a6a80'); tail(s * 0.8, 7, 1.57 - s * 0.25, 7, '#4a6a80') } c.fillStyle = '#9cbccd'; c.strokeStyle = '#4a6a80'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-6.5, 1, -6, -7.5, 0, -7.5); c.bezierCurveTo(6, -7.5, 6.5, 1, 0, 8); c.fill(); c.stroke(); for (const s of [1, -1]) { oval(c, s * 1.9, -2.8, 1.35, 1.8, 0, '#e6eff3'); oval(c, s * 1.9, -2.8, 0.65, 0.9, 0, '#1f3a4c') } c.strokeStyle = '#1f3a4c'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-1.5, 1.7); c.lineTo(1.6, 1.1); c.stroke() })
  else if (slug === 'trichomonas-vaginalis') spot(31.25, 0.55, 8, 'Trichomonas', 'Pear shape, four flagella at the front, a short wavy membrane and a pointed axostyle.', () => { for (const a of [-2.1, -1.75, -1.4, -1.05]) tail(0, -7, a, 9, '#5a6aa0'); c.fillStyle = '#a9b6d8'; c.strokeStyle = '#5a6aa0'; c.lineWidth = 0.35; c.beginPath(); c.ellipse(0, 0, 4.6, 7.4, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); for (let k = 0; k <= 16; k++) { const t = k / 16; const X = 4.4 * Math.cos(-1.2 + t * 1.7) + Math.sin(k * 1.6) * 0.8 + 0.6, Y = 7 * Math.sin(-1.2 + t * 1.7); if (k) c.lineTo(X, Y); else c.moveTo(X, Y) } c.strokeStyle = '#8a2358'; c.stroke(); c.strokeStyle = '#d9c07a'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-0.4, -5.5); c.lineTo(-0.2, 11); c.stroke(); oval(c, -0.6, -3.4, 1.5, 2.3, 0.2, '#4b2f82') })
  else if (slug === 'balantidium-coli') spot(125, 0.7, 34, 'Balantidium', 'The largest protozoan in humans. Short cilia cover it, and the nucleus is kidney-shaped.', (r) => { c.strokeStyle = '#6d7f55'; c.lineWidth = 0.5; c.beginPath(); for (let k = 0; k < 110; k++) { const a = (k / 110) * TAU; c.moveTo(Math.cos(a) * 24, Math.sin(a) * 34); c.lineTo(Math.cos(a + 0.05) * 27.5, Math.sin(a + 0.05) * 37.5) } c.stroke(); oval(c, 0, 0, 24.5, 34.5, 0, '#b6c39a'); for (let k = 0; k < 70; k++) dot(c, (r(k + 40) - 0.5) * 36, (r(k + 120) - 0.5) * 50, 1 + r(k) * 0.9, 'rgba(110,125,80,.45)'); c.strokeStyle = '#5a3a86'; c.lineWidth = 7.5; c.lineCap = 'round'; c.beginPath(); c.arc(-3, 2, 11, 0.6, 3.5); c.stroke(); dot(c, 8, -16, 4.6, '#e3ecd6'); dot(c, -8, 21, 3.8, '#e3ecd6'); c.fillStyle = '#6d7f55'; c.beginPath(); c.moveTo(4, -33); c.lineTo(13, -29); c.lineTo(7, -22); c.fill() })
  else if (slug === 'ascaris-lumbricoides') spot(125, 0.75, 30, 'Ascaris egg', 'Round, about 60 µm, with a thick, knobbly golden shell.', () => { for (let k = 0; k < 34; k++) { const a = (k / 34) * TAU; dot(c, Math.cos(a) * 31, Math.sin(a) * 25.5, 3.4, '#a5702e') } oval(c, 0, 0, 30, 24.5, 0, '#c08a3e'); oval(c, 0, 0, 25, 20, 0, '#efe0b4'); blob(c, 0, 0, 17, 0.07, 0.4, 10, 15); c.fillStyle = '#a98a4e'; c.fill(); for (let k = 0; k < 40; k++) dot(c, (rnd(k, 1, 1) - 0.5) * 22, (rnd(k, 2, 1) - 0.5) * 20, 1.1, '#8a6c38') })
  else if (slug === 'enterobius-vermicularis') spot(100, 0.8, 27, 'Pinworm egg', 'Oval, flat on one side, with a thin clear shell and a folded larva.', () => { c.fillStyle = '#f7f8f0'; c.strokeStyle = '#8d8f76'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-27, 5); c.bezierCurveTo(-24, -18, 24, -18, 27, 5); c.bezierCurveTo(24, 10, -24, 10, -27, 5); c.fill(); c.stroke(); c.strokeStyle = '#a3956a'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-15, 1); c.lineTo(13, 2); c.arc(13, -3, 5, 1.57, -1.57, true); c.lineTo(-8, -7); c.stroke() })
  else if (slug === 'schistosoma') spot(200, 0.8, 60, 'Schistosoma egg', 'About 140 µm long, with a sharp spine at the side.', () => { c.fillStyle = '#d9b46a'; c.strokeStyle = '#8a6526'; c.lineWidth = 2; c.beginPath(); c.moveTo(38, 22); c.lineTo(56, 46); c.lineTo(24, 28); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, 0, 70, 30, 0, 0, TAU); c.fill(); c.stroke(); blob(c, 0, 0, 56, 0.06, 0.3, 12, 21); c.fillStyle = '#b08a48'; c.fill(); for (let k = 0; k < 60; k++) dot(c, (rnd(k, 5, 1) - 0.5) * 84, (rnd(k, 6, 1) - 0.5) * 28, 2, '#8f6b30') })
}

// ---- Tissue ----
const NUC = '#5a3d8f'
const fillAll = (c: Ctx, w: Win, color: string) => { c.fillStyle = color; c.fillRect(w.x0, w.y0, w.x1 - w.x0, w.y1 - w.y0) }
const box = (c: Ctx, x: number, y: number, a: number, b: number, r: number, color: string) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, a, b, Math.min(r, a / 2, b / 2)); c.fill() }
const TISSUE: Record<string, (c: Ctx, w: Win, h: Hits) => void> = {
  onion(c, w, h) { fillAll(c, w, '#a87b34'); each(w, 250, 62.5, 51, (x, y, r, _i, j) => { const X = x + (((j % 2) + 2) % 2) * 125 + (r(1) - 0.5) * 30, a = 246, b = 59; box(c, X + 2, y + 2, a, b, 9, '#f6e4ae'); if (w.s > 0.5) for (let k = 0; k < 16; k++) dot(c, X + 10 + r(k + 5) * 226, y + 8 + r(k + 30) * 46, 1 + r(k), 'rgba(190,150,70,.35)'); const nx = X + 25 + r(2) * 195, ny = y + (r(3) < 0.5 ? 13 : 48); dot(c, nx, ny, 9.5, '#b9762c'); dot(c, nx + 2, ny - 1, 2.6, '#7a4715'); add(h, nx, ny, 10, 'Nucleus', 'Stained golden brown by iodine.'); add(h, X + 125, y + 31, 28, 'Plant cell', 'Long cell of the onion skin with a large vacuole.'); add(h, X + 2, y + 31, 7, 'Cell wall', 'Stiff cellulose wall, found only in plant cells here.') }) },
  leaf(c, w, h) { fillAll(c, w, '#6f9a48'); each(w, 100, 40, 52, (x, y, r, _i, j) => { const X = x + (((j % 2) + 2) % 2) * 50; box(c, X + 1.5, y + 1.5, 97, 37, 6, '#e9f3cf'); const n = 26; for (let k = 0; k < n; k++) { const t = ((k + r(k) * 0.6) / n) * 268, [a, b] = t < 97 ? [t, 5] : t < 134 ? [92, t - 97] : t < 231 ? [97 - (t - 134), 33] : [5, 37 - (t - 231)]; const px = X + 1.5 + Math.max(5, Math.min(92, a)), py = y + 1.5 + Math.max(5, Math.min(32, b)); oval(c, px, py, 3.1, 2.3, r(k + 40) * 3, '#3f8f36'); if (w.s > 3) dot(c, px, py, 0.9, '#2b6b25'); if (k % 5 === 0) add(h, px, py, 3.4, 'Chloroplast', 'Green organelle that makes sugar with light.') } add(h, X + 50, y + 20, 9, 'Vacuole', 'Water-filled space that presses the chloroplasts to the wall.') }) },
  cheek(c, w, h) { fillAll(c, w, '#f3f6fa'); each(w, 100, 100, 53, (x, y, r) => { if (r(0) > 0.85) return; const px = x + 30 + r(1) * 40, py = y + 30 + r(2) * 40, R = 28 + r(3) * 9; blob(c, px, py, R, 0.16, r(4), 9); c.fillStyle = 'rgba(152,186,224,.72)'; c.fill(); c.strokeStyle = '#6d93c4'; c.lineWidth = 0.8; c.stroke(); if (w.s > 1.5) for (let k = 0; k < 26; k++) dot(c, px + (r(k + 9) - 0.5) * R * 1.2, py + (r(k + 40) - 0.5) * R * 1.2, 0.6, 'rgba(70,100,165,.5)'); oval(c, px + 2, py, 5.2, 4.2, r(5) * 3, '#2e4796'); add(h, px + 2, py, 5.5, 'Nucleus', 'Small and dark, near the middle of the cell.'); add(h, px, py, R * 0.9, 'Cheek cell', 'Flat animal cell with a thin membrane and no wall.'); for (let k = 0; k < 7; k++) dot(c, px + (r(k + 70) - 0.5) * R * 1.5, py + (r(k + 80) - 0.5) * R * 1.5, 0.45, '#1d2b6b') }) },
  skin(c, w, h) {
    fillAll(c, w, '#fbf9fa')
    const top = (x: number) => -160 + 6 * Math.sin((x / P) * TAU * 4), base = (x: number) => -40 + 22 * Math.sin((x / P) * TAU * 10) + 8 * Math.sin((x / P) * TAU * 23), step = Math.max(3, 1.5 / w.s)
    const band = (a: (x: number) => number, b: (x: number) => number, color: string) => { c.fillStyle = color; c.beginPath(); c.moveTo(w.x0, a(w.x0)); for (let x = w.x0; x <= w.x1 + step; x += step) c.lineTo(x, a(x)); for (let x = w.x1 + step; x >= w.x0 - step; x -= step) c.lineTo(x, b(x)); c.fill() }
    band(base, () => 1400, '#f3bfcb'); band(() => 1400, () => 3200, '#fdf3e2')
    const G = w.s < 0.4 ? 62.5 : 31.25; c.lineCap = 'round'
    each({ ...w, y0: Math.max(w.y0, 0), y1: Math.min(w.y1, 1400) }, G, G, 54, (x, y, r) => { if (y < base(x) || y > 1390) return; c.strokeStyle = r(0) < 0.5 ? '#e59bb0' : '#f8d5dc'; c.lineWidth = 4 + r(1) * 4; c.beginPath(); c.moveTo(x, y + r(2) * 20); c.quadraticCurveTo(x + G / 2, y + r(3) * 30, x + G * 1.1, y + r(4) * 20); c.stroke(); if (r(5) < 0.35) { oval(c, x + r(6) * G, y + r(7) * G, 4.5, 1.5, r(8) * 3, NUC); add(h, x + r(6) * G, y + r(7) * G, 5, 'Fibroblast nucleus', 'Cell that makes collagen in the dermis.') } if (r(5) > 0.985) { dot(c, x, y, 13, '#fdf0f0'); c.strokeStyle = '#b85a78'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 13, 0, TAU); c.stroke(); add(h, x, y, 14, 'Blood vessel', 'Small vessel in the dermis.') } })
    each({ ...w, y0: Math.max(w.y0, 1400), y1: Math.min(w.y1, 3200) }, 62.5, 62.5, 55, (x, y, r) => { c.strokeStyle = '#d9b3a4'; c.lineWidth = 2; blob(c, x + 31, y + 31, 33, 0.1, r(0), 8); c.stroke() })
    band(top, base, '#c98ab8')
    each({ ...w, y0: Math.max(w.y0, -190), y1: Math.min(w.y1, 0) }, 10, 10, 56, (x, y, r) => { const t = (y - top(x)) / (base(x) - top(x)); if (t < 0.24 || t > 0.98) return; const px = x + r(0) * 5, py = y + r(1) * 5; oval(c, px, py, t > 0.85 ? 2 : 3 - t, t > 0.85 ? 3.4 : 1.1 + t * 1.6, 0, t > 0.85 ? '#43307a' : '#6d4f9c'); add(h, px, py, 4, t > 0.85 ? 'Basal cell' : 'Keratinocyte', t > 0.85 ? 'Deepest epidermis layer. New cells form here.' : 'Cells flatten on their way to the surface.') })
    band((x) => top(x) - 18, (x) => top(x) + 22, '#e98aa0')
    if (w.s > 0.5) { c.strokeStyle = '#f9cdd6'; c.lineWidth = 1; for (const d of [-10, 0, 10]) { c.beginPath(); for (let x = w.x0; x <= w.x1; x += step) { const y = top(x) + d + 3 * Math.sin(x / 9 + d); if (x === w.x0) c.moveTo(x, y); else c.lineTo(x, y) } c.stroke() } }
    for (let x = Math.floor(w.x0 / 60) * 60; x < w.x1; x += 60) add(h, x, top(x), 12, 'Stratum corneum', 'Dead, flat, keratin-filled cells protect the surface.')
  },
  muscle(c, w, h) { fillAll(c, w, '#fbeef0'); each(w, 1000, 50, 57, (x, y, r) => { box(c, x - 1, y + 2, 1002, 45, 5, r(0) < 0.5 ? '#e47f8e' : '#db7282'); add(h, x + 500, y + 24, 14, 'Muscle fibre', 'One long cell with many nuclei.') }, 0)
    if (w.s > 1.1) { c.fillStyle = 'rgba(150,35,65,.42)'; each(w, 1000, 50, 58, (_x, y) => { for (let x = Math.floor(w.x0 / 2.5) * 2.5; x < w.x1; x += 2.5) c.fillRect(x, y + 3, 1.15, 43) }, 0) }
    each(w, 100, 50, 59, (x, y, r) => { const px = x + r(0) * 95, py = y + (r(1) < 0.5 ? 4 : 45); oval(c, px, py, 7, 1.9, 0, NUC); add(h, px, py, 7, 'Nucleus', 'Flat, at the edge of the fibre. This is typical of skeletal muscle.') }) },
  cardiac(c, w, h) { fillAll(c, w, '#fdf1f1'); each(w, 125, 25, 60, (x, y, r, i, j) => { const X = x + (((j % 2) + 2) % 2) * 62, k = r(0) < 0.5 ? '#df7f88' : '#d6717c'; box(c, X, y + 1.5 + r(1) * 2, 124, 20, 7, k); if (r(2) < 0.35) { c.strokeStyle = k; c.lineWidth = 10; c.beginPath(); c.moveTo(X + 30, y + 12); c.lineTo(X + 72, y + 36); c.stroke() } if (w.s > 1.6) { c.fillStyle = 'rgba(150,35,55,.25)'; for (let q = 3; q < 122; q += 2.6) c.fillRect(X + q, y + 3, 1, 17) } c.fillStyle = '#8f1f3c'; c.fillRect(X + 123, y + 2, 2, 19); add(h, X + 124, y + 11, 5, 'Intercalated disc', 'Dark line where two heart muscle cells join and pass on the signal.'); oval(c, X + 58, y + 12, 7, 3.6, 0, NUC); add(h, X + 58, y + 12, 7, 'Central nucleus', 'Heart muscle cells have one nucleus in the middle.'); void i }) },
  liver(c, w, h) { liver(c, w, h, false) },
  'liver-fatty'(c, w, h) { liver(c, w, h, true) },
  kidney(c, w, h) {
    fillAll(c, w, '#f7dbe1')
    const tufts: [number, number][] = []
    each(w, 250, 250, 61, (x, y, r) => { if (r(0) < 0.7) tufts.push([x + 125 + (r(1) - 0.5) * 60, y + 125 + (r(2) - 0.5) * 60]) })
    each(w, 50, 50, 62, (x, y, r, _i, j) => { const px = x + 25 + (((j % 2) + 2) % 2) * 25, py = y + 25; if (tufts.some(([a, b]) => Math.hypot(a - px, b - py) < 112)) return; const R = 20 + r(0) * 5, near = r(1) < 0.65; blob(c, px, py, R, 0.08, r(2), 9); c.fillStyle = near ? '#dd7c93' : '#efb2c2'; c.fill(); blob(c, px, py, R * (near ? 0.3 : 0.52), 0.16, r(3), 8); c.fillStyle = '#fffafa'; c.fill(); const n = near ? 6 : 9; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r(4); dot(c, px + Math.cos(a) * R * 0.72, py + Math.sin(a) * R * 0.72, 2.7, NUC) } add(h, px, py, R, near ? 'Proximal tubule' : 'Distal tubule', near ? 'Tall pink cells and a narrow lumen: most water and salt returns here.' : 'Paler, low cells and a clear lumen.') })
    for (const [a, b] of tufts) { dot(c, a, b, 88, '#e58fa4'); dot(c, a, b, 84, '#fffafb'); for (let k = 0; k < 26; k++) { const q = k * 2.4, z = 11 * Math.sqrt(k); dot(c, a + Math.cos(q) * z, b + Math.sin(q) * z, 15, '#e797ab') } if (w.s > 0.3) for (let k = 0; k < 95; k++) { const q = k * 2.4 + 1, z = 7 * Math.sqrt(k); dot(c, a + Math.cos(q) * z, b + Math.sin(q) * z, 2.7, NUC) } add(h, a, b, 70, 'Glomerulus', 'Tuft of capillaries that filters blood.'); add(h, a + 80, b, 12, 'Bowman space', 'The filtrate collects here.') }
  },
  lung(c, w, h) { lung(c, w, h, false) },
  'lung-pneumonia'(c, w, h) { lung(c, w, h, true) },
  intestine(c, w, h) {
    fillAll(c, w, '#fcfafb')
    const x0 = Math.floor(w.x0 / 125) - 1, x1 = Math.ceil(w.x1 / 125) + 1
    c.fillStyle = '#f6cdd6'; c.fillRect(w.x0, 0, w.x1 - w.x0, 260); c.fillStyle = '#e08296'; c.fillRect(w.x0, 260, w.x1 - w.x0, 150); c.fillStyle = '#d06f86'; c.fillRect(w.x0, 330, w.x1 - w.x0, 80)
    each({ ...w, y0: Math.max(w.y0, 260), y1: Math.min(w.y1, 400) }, 25, 20, 63, (x, y, r) => { if (y < 262 || y > 405) return; oval(c, x + r(0) * 25, y + r(1) * 18, y < 330 ? 6 : 2, 1.7, 0, NUC); add(h, x + 12, y + 9, 6, 'Smooth muscle', 'Two layers move the food along.') })
    for (let i = x0; i <= x1; i++) {
      const n = ((i % 8) + 8) % 8, X = i * 125 + 62, H = 330 + rnd(n, 1, 1) * 90
      for (const [grow, color] of [[48, '#d982a5'], [25, '#f7d3da']] as const) { c.fillStyle = color; c.beginPath(); c.moveTo(X - grow, 20); c.lineTo(X - grow * 0.85, -H + 50); c.quadraticCurveTo(X, -H - grow * 1.5 + 30, X + grow * 0.85, -H + 50); c.lineTo(X + grow, 20); c.fill() }
      c.strokeStyle = '#c25a74'; c.lineWidth = 5; c.beginPath(); c.moveTo(X, 10); c.lineTo(X, -H + 60); c.stroke()
      const m = Math.floor(H / 9); for (let k = 0; k < m; k++) for (const s of [1, -1]) { const y = -k * 9 + 8, px = X + s * (33 - (k / m) * 4); if (rnd(n * 100 + k, s + 2, 5) < 0.2) { oval(c, X + s * 38, y, 7, 4, 0, '#e9f0fb'); add(h, X + s * 38, y, 6, 'Goblet cell', 'Clear cell that releases mucus.') } else { oval(c, px, y, 3.8, 2.3, 0, NUC); if (k % 3 === 0) add(h, px, y, 5, 'Enterocyte', 'Tall cell that absorbs nutrients.') } }
      for (let k = 0; k < 14; k++) dot(c, X + (rnd(n, k, 8) - 0.5) * 36, -rnd(n, k, 9) * H * 0.85, 2.2, '#7a5fae')
      add(h, X, -H + 40, 30, 'Tip of a villus', 'Villi enlarge the surface for absorption.')
      const C = X + 62; oval(c, C, 90, 26, 80, 0, '#cf7ba2'); oval(c, C, 80, 8, 70, 0, '#fdf4f7'); for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; oval(c, C + Math.cos(a) * 19, 90 + Math.sin(a) * 70, 3.4, 2.4, a, NUC) } add(h, C, 90, 26, 'Crypt', 'New epithelial cells form here.')
    }
  },
  nerve(c, w, h) { fillAll(c, w, '#f0dfb8'); c.lineCap = 'round'
    each(w, 50, 50, 64, (x, y, r) => { c.strokeStyle = r(0) < 0.5 ? 'rgba(130,90,40,.3)' : 'rgba(95,60,25,.38)'; c.lineWidth = 0.7 + r(1); c.beginPath(); c.moveTo(x + r(2) * 20, y + r(3) * 50); c.quadraticCurveTo(x + 40, y + r(4) * 60, x + 80, y + r(5) * 50); c.stroke(); if (r(6) < 0.6) { const px = x + r(7) * 50, py = y + r(8) * 50; dot(c, px, py, 3, '#8a6538'); add(h, px, py, 4, 'Glial cell nucleus', 'Support cells outnumber neurons here.') } })
    each(w, 250, 250, 65, (x, y, r) => { const px = x + 70 + r(1) * 110, py = y + 70 + r(2) * 110, n = 6; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r(k + 5), L = 70 + r(k + 12) * 70; for (let q = 0; q < 5; q++) { c.strokeStyle = '#4a2d14'; c.lineWidth = 11 * (1 - q / 5) + 1.4; c.beginPath(); const at = (t: number): [number, number] => [px + Math.cos(a + Math.sin(t * 3) * 0.12) * L * t, py + Math.sin(a + Math.sin(t * 3) * 0.12) * L * t]; c.moveTo(...at(q / 5)); c.lineTo(...at((q + 1) / 5)); c.stroke() } add(h, px + Math.cos(a) * L * 0.6, py + Math.sin(a) * L * 0.6, 9, k ? 'Dendrite' : 'Axon', k ? 'Branch that receives signals.' : 'Long process that sends the signal on.') } blob(c, px, py, 25, 0.16, r(3), 8); c.fillStyle = '#5c3a1a'; c.fill(); dot(c, px, py, 9, '#d9bd84'); dot(c, px, py, 3, '#3a2008'); add(h, px, py, 24, 'Neuron cell body', 'Large cell with a pale nucleus and a dark nucleolus.') }) },
}
function liver(c: Ctx, w: Win, h: Hits, fatty: boolean) {
  fillAll(c, w, fatty ? '#f3d2cb' : '#efb0ae')
  const vein = (x: number, y: number): [number, number, number] => { let best: [number, number, number] = [0, 0, 1e9]; const j0 = Math.floor(y / 500); for (let j = j0 - 1; j <= j0 + 1; j++) { const off = (((j % 2) + 2) % 2) * 250, i0 = Math.floor((x - off) / 500); for (let i = i0; i <= i0 + 1; i++) { const X = i * 500 + off, Y = j * 500 + 250, d = Math.hypot(X - x, Y - y); if (d < best[2]) best = [X, Y, d] } } return best }
  each(w, 25, 25, 70, (x, y, r) => { const px = x + 12.5 + (r(0) - 0.5) * 5, py = y + 12.5 + (r(1) - 0.5) * 5, [X, Y, d] = vein(px, py); if (d < 44) return; put(c, px, py, Math.atan2(py - Y, px - X), () => { box(c, -11.5, -10, 23, 20, 5, r(2) < 0.5 ? (fatty ? '#e9aaa3' : '#dd8589') : fatty ? '#efb9b0' : '#e59297'); const fat = fatty && r(3) < 0.62; if (fat) { const R = 5 + r(4) * 4.5; dot(c, 0, 0, R, '#fffdfb'); dot(c, R * 0.95, 3, 2.3, NUC) } else { dot(c, 0, 0, 3.7, NUC); if (w.s > 2) dot(c, 0.7, -0.5, 1, '#2d1a5c'); if (r(5) < 0.15) dot(c, 7, 4, 3.5, NUC) } }); const fat = fatty && r(3) < 0.62; add(h, px, py, 10, fat ? 'Liver cell with fat droplet' : 'Hepatocyte', fat ? 'A clear fat droplet pushes the nucleus to the edge.' : 'Liver cell with a round central nucleus.') })
  each(w, 500, 500, 71, (x, y, r, _i, j) => {
    const X = x + (((j % 2) + 2) % 2) * 250, Y = y + 250; c.strokeStyle = fatty ? '#fdeeea' : '#fdeeee'; c.lineCap = 'round'
    for (let k = 0; k < 44; k++) { const a = (k / 44) * TAU; c.lineWidth = fatty ? 2 : 3.6; c.beginPath(); for (let q = k % 2 ? 6 : 2; q <= 13; q++) { const R = 18 * q, t = a + 0.05 * Math.sin(q * 1.3 + k); if (q === (k % 2 ? 6 : 2)) c.moveTo(X + Math.cos(t) * R, Y + Math.sin(t) * R); else c.lineTo(X + Math.cos(t) * R, Y + Math.sin(t) * R) } c.stroke(); add(h, X + Math.cos(a) * 130, Y + Math.sin(a) * 130, 4, 'Sinusoid', 'Wide capillary between rows of liver cells.') }
    blob(c, X, Y, 40, 0.06, r(0), 12); c.fillStyle = '#fffafa'; c.fill(); c.strokeStyle = '#d0798a'; c.lineWidth = 2.5; c.stroke(); add(h, X, Y, 38, 'Central vein', 'Blood from the sinusoids leaves the lobule here.')
  })
}
function lung(c: Ctx, w: Win, h: Hits, sick: boolean) {
  fillAll(c, w, sick ? '#dd8c9e' : '#eba3b2')
  each(w, 125, 125, 72, (x, y, r, _i, j) => {
    const px = x + 62 + (((j % 2) + 2) % 2) * 62 + (r(0) - 0.5) * 16, py = y + 62 + (r(1) - 0.5) * 16, R = sick ? 60 : 67
    blob(c, px, py, R, 0.09, r(2), 9); c.fillStyle = sick ? '#f7d9dc' : '#fffcfc'; c.fill()
    if (sick) for (let k = 0; k < 46; k++) { const a = k * 2.4, z = 8.2 * Math.sqrt(k), X = px + Math.cos(a) * z, Y = py + Math.sin(a) * z; dot(c, X, Y, 5, '#f2bcc6'); if (w.s > 0.6) { dot(c, X - 1.6, Y, 1.7, NUC); dot(c, X + 1.5, Y - 0.8, 1.6, NUC); dot(c, X + 0.3, Y + 1.6, 1.4, NUC) } else dot(c, X, Y, 2.4, NUC); if (k % 4 === 0) add(h, X, Y, 6, 'Neutrophil in the air space', 'Air spaces full of neutrophils are typical of bacterial pneumonia.') }
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU + r(3); const X = px + Math.cos(a) * (R + 2), Y = py + Math.sin(a) * (R + 2); oval(c, X, Y, 4.4, 1.9, a + 1.57, NUC); if (k % 3 === 0) add(h, X, Y, 5, 'Alveolar wall', 'Very thin wall with capillaries, where gases are exchanged.') }
    if (!sick) add(h, px, py, 40, 'Alveolus', 'Empty air space.')
  })
}

// ---- One field ----
function paint(c: Ctx, w: Win, o: Options, h: Hits) {
  const f = o.config
  if (f.kind === 'blood') paintBlood(c, w, f, h)
  else if (f.kind === 'bacteria') paintBacteria(c, w, o, h)
  else if (f.kind === 'fungus') paintFungus(c, w, f.organism!, h)
  else if (f.kind === 'parasite') paintParasite(c, w, f.organism!, h)
  else TISSUE[f.pattern ?? f.tissue ?? '']?.(c, w, h)
}
const LAYERED = ['skin', 'intestine'], tiles = new Map<string, HTMLCanvasElement>()
/**
 * Draws the field centred at (x, y) µm and `um` µm wide. Very wide fields are filled with one drawn square, which
 * keeps moving the stage fast. Returns the objects that can be named.
 */
export function drawField(c: Ctx, px: number, { x, y, um, ...o }: Options & { x: number; y: number; um: number }): Hit[] {
  const s = px / um, half = um / 2, hits: Hit[] = [], w: Win = { x0: x - half, y0: y - half, x1: x + half, y1: y + half, s }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, px, px)
  if (um > 900 && !LAYERED.includes(o.config.pattern ?? o.config.tissue ?? '')) {
    const size = Math.max(64, Math.round(P * s)), key = `${JSON.stringify(o.config)}|${size}|${o.look ? JSON.stringify((o.config.mix ?? [o.config.organism!]).map((m) => { const q = o.models(m); return q && o.look!(q.metadata ?? q) })) : ''}`
    let t = tiles.get(key)
    if (!t) { t = document.createElement('canvas'); t.width = t.height = size; const q = t.getContext('2d')!, k = size / P; q.scale(k, k); paint(q, { x0: 0, y0: 0, x1: P, y1: P, s: k }, o, null); if (tiles.size > 24) tiles.delete(tiles.keys().next().value!); tiles.set(key, t) }
    const pat = c.createPattern(t, 'repeat')!, k = (P * s) / size
    pat.setTransform(new DOMMatrix([k, 0, 0, k, -w.x0 * s, -w.y0 * s])); c.fillStyle = pat; c.fillRect(0, 0, px, px)
    return hits
  }
  c.setTransform(s, 0, 0, s, -w.x0 * s, -w.y0 * s)
  paint(c, w, o, um < 700 ? hits : null)
  c.setTransform(1, 0, 0, 1, 0, 0)
  return hits.reverse()
}
export const hitAt = (hits: Hit[], x: number, y: number) => hits.filter((h) => Math.hypot(h.x - x, h.y - y) <= h.r).sort((a, b) => a.r - b.r)[0]
