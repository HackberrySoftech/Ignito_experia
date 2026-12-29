/** Beat-by-beat heart: rhythm generator, synthetic lead II ECG, ventricular volume and a two-element Windkessel. */
export const RHYTHMS = {
  sinus: { name: "Normal sinus rhythm", hr: 72, note: "The sinus node starts every beat. One P wave comes before each QRS." },
  bradycardia: { name: "Sinus bradycardia", hr: 44, note: "Fewer than 60 beats per minute. Filling is longer, so stroke volume rises." },
  tachycardia: { name: "Sinus tachycardia", hr: 135, note: "More than 100 beats per minute. Diastole shortens, so the ventricles have less time to fill." },
  afib: { name: "Atrial fibrillation", hr: 110, note: "The atria quiver. No P waves, and the ventricular rhythm is irregular. The atrial contribution to filling is lost." },
  pvc: { name: "Premature ventricular beats", hr: 74, note: "Every fourth beat starts early in a ventricle: a wide QRS, a weak pulse, then a pause." },
  block: { name: "Complete heart block", hr: 36, note: "Atria and ventricles beat independently. P waves march through a slow escape rhythm." },
  vfib: { name: "Ventricular fibrillation", hr: 0, note: "Chaotic activity with no pumping. Blood pressure collapses. This rhythm needs defibrillation." },
};
export const defaults = { rhythm: "sinus", rate: 1, contractility: 1, view: "outside", sound: false };
export const create = () => ({ t: 0, beatT: 0, rr: 0.83, beat: 0, early: false, atrialT: 0, ecgNow: 0, ecg: [], sampleT: 0, contraction: 0, atrial: 0, lv: 120, edv: 120, esv: 50, pressure: 85, sys: 120, dia: 78, hiP: 85, loP: 85, sv: 70, hr: 72, stun: 0, seed: 7, noise: 0 });

const g = (t, mu, sd, a) => a * Math.exp(-((t - mu) ** 2) / (2 * sd * sd));
const rand = (s) => { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; };
const pWave = (t) => g(t, 0.08, 0.022, 0.14);
/** QRS–T measured from the start of ventricular activation. */
const qrst = (t, rr, wide) => {
  const qt = 0.36 * Math.sqrt(rr);
  return wide
    ? g(t, 0.06, 0.035, 1.25) + g(t, 0.15, 0.04, -0.5) + g(t, 0.34, 0.05, -0.4)
    : g(t, 0.02, 0.007, -0.12) + g(t, 0.045, 0.011, 1.15) + g(t, 0.072, 0.009, -0.26) + g(t, qt * 0.8, 0.038, 0.28);
};
const PR = 0.16;

function nextBeat(s, p) {
  const hr = Math.max(25, RHYTHMS[p.rhythm].hr * p.rate);
  s.beat += 1;
  s.early = p.rhythm === "pvc" && s.beat % 4 === 3;
  const base = 60 / hr;
  s.rr = p.rhythm === "afib" ? base * (0.65 + 0.75 * rand(s)) : p.rhythm === "pvc" ? (s.beat % 4 === 2 ? base * 0.62 : s.early ? base * 1.38 : base) : base;
  s.beatT = 0;
}

export function step(s, p, dt) {
  s.t += dt;
  const flat = s.stun > 0;
  if (flat) s.stun -= dt;
  const fib = p.rhythm === "vfib" && !flat;
  let ecg = 0, squeeze = 0, atrial = 0;
  if (fib) {
    s.noise += dt;
    const n = s.noise;
    ecg = 0.38 * Math.sin(29 * n + 2 * Math.sin(3.1 * n)) + 0.24 * Math.sin(41 * n + 1.7) * Math.sin(2.3 * n) + 0.12 * Math.sin(67 * n);
    squeeze = 0.1 + 0.05 * Math.sin(38 * n);
    s.hr = 0;
    s.sv = 0;
  } else if (!flat) {
    s.beatT += dt;
    if (s.beatT >= s.rr) { s.sv = Math.max(0, s.edv - s.esv); s.hr += (60 / s.rr - s.hr) * 0.4; if (Math.abs(60 / s.rr - s.hr) > 40) s.hr = 60 / s.rr; nextBeat(s, p); }
    const t = s.beatT, v = t - PR, noAtria = p.rhythm === "afib";
    if (p.rhythm === "block") { s.atrialT = (s.atrialT + dt) % 0.8; ecg += pWave(s.atrialT); atrial = bump(s.atrialT, 0.06, 0.16); }
    else if (!noAtria && !s.early) { ecg += pWave(t); atrial = bump(t, 0.06, 0.16); }
    if (noAtria) ecg += 0.045 * Math.sin(s.t * 41) + 0.035 * Math.sin(s.t * 57 + 1);
    ecg += qrst(v, s.rr, s.early || p.rhythm === "block");
    const sys = 0.3 * Math.sqrt(Math.min(1.1, s.rr)) + 0.02;
    squeeze = bump(v, 0.05, sys);
    // Filling: rapid early phase plus the atrial kick.
    const diastole = Math.max(0.05, s.rr - sys);
    const kick = noAtria ? 0 : 1;
    const early = s.early ? 0.6 : 1;
    s.edv = (68 + 40 * (1 - Math.exp(-diastole / 0.17)) + 12 * kick + 14 * Math.min(1, Math.max(0, diastole - 0.6))) * early;
    const ef = Math.min(0.78, 0.585 * p.contractility);
    s.esv = s.edv * (1 - ef);
  }
  const before = s.lv;
  const target = fib || flat ? 128 : s.edv - (s.edv - s.esv) * squeeze;
  s.lv += (target - s.lv) * Math.min(1, dt * 30);
  const ejected = !fib && !flat && squeeze > 0.02 && s.lv < before ? before - s.lv : 0;
  // Windkessel: C in mL/mmHg, R in mmHg·s/mL. Baroreflex: resistance falls when output is high.
  const R = 1.05 * Math.min(1.5, Math.max(0.5, (5 / Math.max(0.5, cardiacOutput(s))) ** 0.7));
  s.pressure += ejected / 1.5 - ((s.pressure - 6) * dt) / (R * 1.5);
  s.pressure = Math.max(6, s.pressure);
  s.hiP = Math.max(s.hiP, s.pressure);
  s.loP = Math.min(s.loP, s.pressure);
  if ((s.windowT = (s.windowT || 0) + dt) > Math.max(1, s.rr * 1.1)) { s.sys = s.hiP; s.dia = s.loP; s.hiP = s.loP = s.pressure; s.windowT = 0; }
  s.contraction = squeeze;
  s.atrial = atrial;
  s.ecgNow = ecg;
  s.sampleT += dt;
  while (s.sampleT >= 0.01) { s.sampleT -= 0.01; s.ecg.push(+ecg.toFixed(3)); }
  if (s.ecg.length > 600) s.ecg.splice(0, s.ecg.length - 600);
}
/** Smooth 0→1→0 pulse that starts at `start` and lasts `len`. */
function bump(t, start, len) {
  const x = (t - start) / len;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * Math.min(1, x)) ** 1.2;
}
export const cardiacOutput = (s) => (s.hr * s.sv) / 1000;

/** Delivers a shock. Returns the rhythm that follows and what to tell the student. */
export function shock(s, p) {
  if (p.rhythm !== "vfib") return { ok: false, rhythm: p.rhythm, message: "Shock not advised: this rhythm still has an organised beat. An unsynchronised shock could cause fibrillation." };
  s.stun = 1.4;
  s.beatT = 0;
  return { ok: true, rhythm: "sinus", message: "Shock delivered. All heart muscle depolarised together, and after a short pause the sinus node took over." };
}
