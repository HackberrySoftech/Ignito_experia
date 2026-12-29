/** Glomerular filtration (Starling forces) and tubular handling for both kidneys. 1 s of simulation ≈ 1 min. */
export const defaults = { map: 93, adh: 0.5, glucose: 95, damage: 0, view: "nephron" };
export const create = () => ({ t: 0, filtered: 0, urine: 0, proteinLost: 0, glucoseLost: 0, history: [], nextSample: 0, clock: 0 });
const GLUCOSE_TM = 375; // mg/min
const URINE_SOLUTE = 0.42; // mOsm/min

export function filtration({ map, adh, glucose, damage }) {
  // Autoregulation holds glomerular pressure steady between about 80 and 160 mmHg.
  const pgc = map < 80 ? 55 - (80 - map) * 0.34 : map > 160 ? 55 + (map - 160) * 0.15 : 55 + (map - 93) * 0.015;
  const kf = 12.5 * (1 - 0.7 * damage);
  const net = Math.max(0, pgc - 15 - 30);
  const gfr = kf * net;
  const glucoseFiltered = (gfr * glucose) / 100;
  const glucoseLost = Math.max(0, glucoseFiltered - GLUCOSE_TM);
  const osmolality = 60 + 1140 * adh * (1 - 0.6 * damage);
  const solute = URINE_SOLUTE * Math.min(1, gfr / 60) + glucoseLost / 180;
  const flow = Math.min(gfr * 0.2, (solute / osmolality) * 1000);
  return { pgc, net, gfr, glucoseFiltered, glucoseLost, osmolality: gfr > 0 ? osmolality : 0, flow, waterBack: gfr > 0 ? 100 * (1 - flow / gfr) : 0, protein: damage * 2.4 * (gfr > 0 ? 1 : 0), plasmaFlow: 625 };
}
export function step(s, p, dt) {
  const f = filtration(p);
  s.t += dt;
  s.clock += dt * (0.25 + f.gfr / 125);
  s.filtered += (f.gfr * dt) / 1000;
  s.urine += f.flow * dt;
  s.proteinLost += f.protein * dt;
  s.glucoseLost += f.glucoseLost * dt;
  if (s.t >= s.nextSample) {
    s.nextSample = s.t + 1;
    s.history.push({ t: Math.round(s.t), gfr: Math.round(f.gfr), flow: +f.flow.toFixed(2) });
    if (s.history.length > 160) s.history.shift();
  }
}
