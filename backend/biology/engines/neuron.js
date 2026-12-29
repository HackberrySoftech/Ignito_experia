/** Hodgkin–Huxley membrane (squid axon, 6.3 °C). 1 s of simulation = 4 ms of membrane time. */
export const MS_PER_SECOND = 4;
export const defaults = { stimulus: 12, myelin: true, drug: "none", view: "lobes", continuous: false };
export const DRUGS = {
  none: { name: "None", na: 1, k: 1, note: "" },
  ttx: { name: "Tetrodotoxin (Na⁺ block)", na: 0.05, k: 1, note: "Sodium channels are blocked, so no action potential can start." },
  tea: { name: "TEA (K⁺ block)", na: 1, k: 0.25, note: "Potassium channels are slowed, so the membrane repolarises late and the spike is wide." },
};
export const create = () => ({ t: 0, ms: 0, v: -65, m: 0.053, h: 0.596, n: 0.318, pulse: 0, above: false, spikes: 0, impulses: [], release: 0, epsp: 0, peak: -65, history: [], nextSample: 0 });
const ratio = (x, y) => (Math.abs(x / y) < 1e-6 ? y : x / (1 - Math.exp(-x / y)));

/** Delivers a 1 ms current pulse. */
export const stimulate = (s) => { s.pulse = 1; };

export function step(s, p, dt) {
  const drug = DRUGS[p.drug];
  const total = dt * MS_PER_SECOND, n = Math.max(1, Math.ceil(total / 0.02)), d = total / n;
  s.t += dt;
  for (let i = 0; i < n; i++) {
    const v = s.v;
    const I = p.continuous || s.pulse > 0 ? p.stimulus * (p.continuous ? 1 : 1.6) : 0;
    s.pulse = Math.max(0, s.pulse - d);
    const am = 0.1 * ratio(v + 40, 10), bm = 4 * Math.exp(-(v + 65) / 18);
    const ah = 0.07 * Math.exp(-(v + 65) / 20), bh = 1 / (1 + Math.exp(-(v + 35) / 10));
    const an = 0.01 * ratio(v + 55, 10), bn = 0.125 * Math.exp(-(v + 65) / 80);
    s.m += d * (am * (1 - s.m) - bm * s.m);
    s.h += d * (ah * (1 - s.h) - bh * s.h);
    s.n += d * (an * (1 - s.n) - bn * s.n);
    const ion = 120 * drug.na * s.m ** 3 * s.h * (v - 50) + 36 * drug.k * s.n ** 4 * (v + 77) + 0.3 * (v + 54.4);
    s.v += d * (I - ion);
    s.ms += d;
    if (!s.above && s.v > 0) { s.above = true; s.spikes += 1; s.impulses.push(0); s.peak = -65; }
    if (s.above && s.v < -30) s.above = false;
    s.peak = Math.max(s.peak, s.v);
    if (s.ms >= s.nextSample) {
      s.nextSample = s.ms + 0.1;
      s.history.push({ t: +s.ms.toFixed(1), v: +s.v.toFixed(1) });
      if (s.history.length > 220) s.history.shift();
    }
  }
  // Travel along the drawn axon is slowed for viewing; the ratio between fibres is compressed too.
  const speed = p.myelin ? 0.85 : 0.28;
  s.impulses = s.impulses.map((x) => x + dt * speed);
  if (s.impulses.some((x) => x >= 1)) { s.release = 1; s.epsp = 1; }
  s.impulses = s.impulses.filter((x) => x < 1);
  s.release = Math.max(0, s.release - dt / 1.6);
  s.epsp *= Math.exp(-dt / 1.2);
}
export const conductionVelocity = (myelin) => (myelin ? 60 : 1);
