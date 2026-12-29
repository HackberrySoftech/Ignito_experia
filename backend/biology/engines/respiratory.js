/**
 * Single-compartment lung (R·flow + V/C = muscle pressure) with alveolar gas equation, shunt and Hill
 * saturation. `drive` is the extra effort the body makes on its own in each condition.
 */
export const CONDITIONS = {
  normal: { name: "Healthy", R: 2, C: 0.1, shunt: 0.03, dead: 0.15, drive: 1, gap: 5, note: "Compliant lungs and wide airways. Little effort moves a normal breath." },
  asthma: { name: "Asthma", R: 9, C: 0.1, shunt: 0.07, dead: 0.18, drive: 1.6, gap: 12, note: "Narrow airways raise resistance. Air leaves slowly, so breathing out is prolonged." },
  copd: { name: "COPD", R: 7, C: 0.16, shunt: 0.1, dead: 0.24, drive: 1.45, gap: 22, note: "Damaged alveoli lose recoil and airways collapse. Air is trapped and the lungs stay over-inflated." },
  pneumonia: { name: "Pneumonia", R: 3, C: 0.06, shunt: 0.24, dead: 0.16, drive: 1.7, gap: 12, note: "Fluid-filled alveoli receive blood but no air. This shunt responds poorly to extra oxygen." },
  tuberculosis: { name: "Tuberculosis", R: 3, C: 0.075, shunt: 0.12, dead: 0.18, drive: 1.45, gap: 14, note: "Cavities and scarring, mostly in the upper lobes, reduce working lung." },
  fibrosis: { name: "Pulmonary fibrosis", R: 2, C: 0.045, shunt: 0.08, dead: 0.16, drive: 2, gap: 34, note: "Stiff, thickened walls make breathing in hard work and slow oxygen diffusion." },
};
export const defaults = { condition: "normal", rate: 14, effort: 5.5, fio2: 21, view: "lungs" };
export const create = () => ({ t: 0, phase: 0, volume: 0, flow: 0, lo: 9, hi: -9, tv: 0.5, trapped: 0, paco2: 40, pao2: 95, spo2: 97, palv: 100, va: 5, history: [], nextSample: 0 });

export const saturation = (po2) => { const x = (Math.max(0, po2) / 26.8) ** 2.7; return x / (1 + x); };
export const po2For = (sat) => 26.8 * (Math.min(0.9995, sat) / (1 - Math.min(0.9995, sat))) ** (1 / 2.7);

export function step(s, p, dt) {
  const c = CONDITIONS[p.condition];
  s.t += dt;
  const T = 60 / p.rate, ti = T * 0.4;
  s.phase += dt;
  if (s.phase >= T) { s.phase -= T; s.tv = Math.max(0.02, s.hi - s.lo); s.trapped = Math.max(0, s.lo); s.lo = 9; s.hi = -9; }
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const muscle = s.phase < ti ? p.effort * c.drive * Math.sin((Math.PI * s.phase) / ti) ** 0.7 : 0;
    s.flow = (muscle - s.volume / c.C) / c.R;
    s.volume += s.flow * h;
  }
  s.lo = Math.min(s.lo, s.volume);
  s.hi = Math.max(s.hi, s.volume);
  s.va = Math.max(0.3, (s.tv - c.dead) * p.rate);
  const k = 1 - Math.exp(-dt / 7); // body gas stores, compressed in time
  s.paco2 += (Math.min(120, (0.863 * 230) / s.va) - s.paco2) * k;
  s.palv = Math.max(20, (p.fio2 / 100) * 713 - s.paco2 / 0.8);
  const end = saturation(s.palv - c.gap), venous = 0.7;
  const sat = end * (1 - c.shunt) + venous * c.shunt;
  s.spo2 += (sat * 100 - s.spo2) * k;
  s.pao2 = Math.min(s.palv, po2For(s.spo2 / 100));
  if (s.t >= s.nextSample) {
    s.nextSample = s.t + 0.1;
    s.history.push({ t: +s.t.toFixed(1), volume: +s.volume.toFixed(3), flow: +s.flow.toFixed(2) });
    if (s.history.length > 160) s.history.shift();
  }
}
