/**
 * Batch growth of a harmless model bacterium: Baranyi-type lag, Monod limitation, cardinal temperature and pH
 * responses (Rosso) and first-order death. Synthetic teaching strains, not real pathogens.
 */
export const STRAINS = {
  mesophile: { name: "Mesophile (gut type)", t: [8, 37, 46], ph: [4.4, 7, 9], mu: 2.1, oxygen: "either" },
  psychrophile: { name: "Cold-loving", t: [-2, 14, 22], ph: [5, 7.2, 9], mu: 0.7, oxygen: "aerobe" },
  thermophile: { name: "Heat-loving", t: [42, 65, 76], ph: [5, 7, 9], mu: 2.6, oxygen: "aerobe" },
  acidophile: { name: "Acid-loving", t: [10, 37, 46], ph: [1.5, 3.5, 6], mu: 1.2, oxygen: "either" },
};
const N0 = 1e4, YIELD = 2e9;
export const defaults = { strain: "mesophile", temperature: 37, ph: 7, nutrient: 1, salt: 0.5, oxygen: true };
export const create = () => ({ t: 0, started: false, live: N0, dead: 0, food: null, q: 0.02, phase: "Not started", mu: 0, history: [], events: {}, next: 0 });

export function cardinal(x, [lo, opt, hi]) {
  if (x <= lo || x >= hi) return 0;
  const a = (x - hi) * (x - lo) ** 2, b = (opt - lo) * ((opt - lo) * (x - opt) - (opt - hi) * (opt + lo - 2 * x));
  return Math.max(0, Math.min(1, a / b));
}
const cardinalPh = (x, [lo, opt, hi]) => (x <= lo || x >= hi ? 0 : Math.max(0, ((x - lo) * (x - hi)) / ((x - lo) * (x - hi) - (x - opt) ** 2)));
/** Highest growth rate (per hour) for the chosen conditions. */
export function maxRate(p) {
  const s = STRAINS[p.strain] || STRAINS.mesophile;
  const air = s.oxygen === "aerobe" ? (p.oxygen ? 1 : 0) : p.oxygen ? 1 : 0.55;
  return s.mu * cardinal(p.temperature, s.t) * cardinalPh(p.ph, s.ph) * Math.max(0, 1 - (Math.max(0, p.salt - 0.5) / 6.5) ** 1.2) * air;
}
export const doublingMinutes = (mu) => (mu > 0.01 ? (60 * Math.LN2) / mu : null);
/** One simulated hour passes each real second. */
export function step(s, p, dt) {
  if (!s.started) return;
  if (s.food === null) s.food = p.nutrient;
  let left = Math.min(dt, 0.2);
  const strain = STRAINS[p.strain] || STRAINS.mesophile, top = maxRate(p);
  while (left > 0) {
    const h = Math.min(left, 0.01);
    left -= h; s.t += h;
    const lag = s.q / (1 + s.q), limit = s.food / (s.food + 0.03);
    s.q = Math.min(1e6, s.q * Math.exp(top * h));
    s.mu = top * lag * limit;
    const born = Math.min(s.live * (Math.exp(s.mu * h) - 1), s.food * YIELD);
    s.food = Math.max(0, s.food - born / YIELD);
    const heat = p.temperature > strain.t[2] ? 0.35 * (p.temperature - strain.t[2]) : 0;
    const starve = s.food < 0.02 ? 0.1 * Math.min(1, (0.02 - s.food) / 0.02) * Math.min(1, s.hungry / 6 || 0) : 0;
    if (s.food < 0.02) s.hungry = (s.hungry || 0) + h;
    const die = s.live * (1 - Math.exp(-(heat + starve) * h));
    s.live = Math.max(1, s.live + born - die); s.dead += die;
    s.net = s.mu - heat - starve;
  }
  const was = s.phase;
  s.phase = s.net < -0.02 ? "Death phase" : top < 0.02 ? "No growth" : s.food < 0.05 ? "Stationary phase" : s.mu > 0.6 * top ? "Exponential (log) phase" : "Lag phase";
  if (was !== s.phase) s.events[{ "Lag phase": "lag", "Exponential (log) phase": "log", "Stationary phase": "stationary", "Death phase": "death", "No growth": "none" }[s.phase]] = true;
  if (s.t >= s.next) { s.next = s.t + 0.25; s.history.push({ t: +s.t.toFixed(2), live: +Math.log10(s.live).toFixed(3), total: +Math.log10(s.live + s.dead).toFixed(3) }); if (s.history.length > 260) s.history = s.history.filter((_, i) => i % 2 === 0); }
}
/** Turbidity as a photometer would read it. */
export const opticalDensity = (s) => (s.live + s.dead) / 8e8;
