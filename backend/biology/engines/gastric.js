/**
 * Gastric acid–base chemistry. pH is solved from charge balance over strong ions, carbonate, citrate and
 * milk buffers, not looked up. Reactions run in real time; secretion is compressed (1 s ≈ 1 min).
 */
const KW = 2.4e-14; // 37 °C
const K1 = 10 ** -6.1, K2 = 10 ** -10.2; // carbonic acid
const CIT = [10 ** -3.13, 10 ** -4.76, 10 ** -6.4];
const MILK_PK = [4.0, 4.9, 6.6];
const CO2_SAT = 0.004; // mol/L left in solution once bubbling stops
const POUR_SECONDS = 2.5;
export const MAX_VOLUME = 1.2;
const L_PER_MOL = 25.45; // gas at 37 °C, 1 atm

/** One dose: volume (L) and amounts (mol). ENO 5 g = 2.32 g NaHCO3, 0.50 g Na2CO3, 2.18 g citric acid. */
export const MATERIALS = {
  eno: { name: "ENO (fruit salt)", dose: "5 g in 50 mL", volume: 0.05, base: 0.0276 + 2 * 0.00472, carbon: 0.0276 + 0.00472, citrate: 0.01135, note: "Bicarbonate reacts with acid at once: HCO₃⁻ + H⁺ → H₂O + CO₂. The gas causes foam and belching." },
  antacid: { name: "Antacid gel", dose: "10 mL", volume: 0.01, solid: 0.02, note: "Al(OH)₃ and Mg(OH)₂ dissolve as they neutralise acid. No gas forms, and the reaction slows as pH rises." },
  magnesium: { name: "Magnesium hydroxide", dose: "10 mL (800 mg)", volume: 0.01, solid: 0.0274, note: "The white suspension dissolves slowly as it neutralises acid: Mg(OH)₂ + 2HCl → MgCl₂ + 2H₂O. No gas forms." },
  milk: { name: "Milk", dose: "100 mL", volume: 0.1, milk: 0.0025, note: "Proteins and phosphate absorb some acid. Relief is brief: calcium and protein then stimulate more secretion." },
  water: { name: "Water", dose: "100 mL", volume: 0.1, note: "Water only dilutes the acid. Doubling the volume raises pH by about 0.3." },
  trigger: { name: "Acid trigger", dose: "spicy meal stimulus", volume: 0.02, trigger: 1, note: "Gastrin and histamine make parietal cells release more acid. The mucosa becomes redder." },
  ppi: { name: "Proton pump inhibitor", dose: "one simulated tablet", volume: 0.005, ppi: 1, note: "Blocks the H⁺/K⁺ pump. It does not neutralise acid that is already there, so pH rises only slowly." },
};
export const EQUATIONS = {
  eno: "HCl + NaHCO₃ → NaCl + H₂O + CO₂↑", antacid: "Al(OH)₃ + 3HCl → AlCl₃ + 3H₂O", magnesium: "Mg(OH)₂ + 2HCl → MgCl₂ + 2H₂O", milk: "Protein–COO⁻ + H⁺ ⇌ Protein–COOH", water: "Dilution only: no reaction", trigger: "H⁺/K⁺-ATPase releases more H⁺ + Cl⁻", ppi: "H⁺/K⁺-ATPase blocked: less H⁺ released",
};
export const SECRETION = { off: 0, normal: 4.2e-5, high: 1.7e-4 }; // mol H+ per simulated minute

export const defaults = { secretion: "normal" };
export function create() {
  const s = { t: 0, volume: 0.15, acid: 10 ** -1.5 * 0.15, base: 0, carbon: 0, citrate: 0, milk: 0, solid: 0, rebound: 0, stimulus: 0, block: 0, blocking: 0, last: null, co2: 0, co2Rate: 0, pour: null, irritation: 0.8, ph: 1.5, doses: Object.fromEntries(Object.keys(MATERIALS).map((k) => [k, 0])), events: {}, history: [{ t: 0, ph: 1.5, irritation: 80 }], nextSample: 1 };
  s.ph = solvePh(s);
  return s;
}

const milkCharge = (h) => MILK_PK.reduce((a, pk) => a + 10 ** -pk / (10 ** -pk + h), 0);
const MILK_NATIVE = milkCharge(10 ** -6.7); // cations that keep fresh milk at pH 6.7

export function solvePh(s) {
  const V = s.volume;
  const net = (h) => {
    const d1 = h * h + K1 * h + K1 * K2;
    const carb = (K1 * h + 2 * K1 * K2) / d1;
    const [a, b, c] = CIT;
    const d2 = h ** 3 + a * h * h + a * b * h + a * b * c;
    const cit = (a * h * h + 2 * a * b * h + 3 * a * b * c) / d2;
    return h + (s.base + s.milk * MILK_NATIVE - s.acid - s.carbon * carb - s.citrate * cit - s.milk * milkCharge(h)) / V - KW / h;
  };
  let lo = 0, hi = 14; // net() falls as pH rises
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (net(10 ** -mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** Starts pouring one dose. Returns an error message, or null. */
export function add(s, id) {
  const m = MATERIALS[id];
  if (!m) return "Unknown material.";
  if (s.pour) return "Wait until the current dose has been poured.";
  if (s.volume + m.volume > MAX_VOLUME) return "The stomach is full. Reset the experiment to start again.";
  s.pour = { id, left: 1 };
  s.doses[id] = (s.doses[id] || 0) + 1;
  s.last = id;
  (s.events ||= {})[id] = true;
  return null;
}

export function step(s, p, dt) {
  s.t += dt;
  if (s.pour) {
    const m = MATERIALS[s.pour.id], f = Math.min(s.pour.left, dt / POUR_SECONDS);
    s.volume += m.volume * f;
    for (const k of ["base", "carbon", "citrate", "milk", "solid"]) s[k] += (m[k] || 0) * f;
    if (m.milk) s.rebound += f;
    if (m.trigger) s.stimulus = (s.stimulus || 0) + f;
    if (m.ppi) s.blocking = Math.min(1, (s.blocking || 0) + f);
    s.pour.left -= f;
    if (s.pour.left <= 1e-9) s.pour = null;
  }
  const h = 10 ** -s.ph;
  // Dissolution slows as acid is used up and stops near pH 5, where aluminium hydroxide is at equilibrium.
  const dissolved = s.solid * (1 - Math.exp((-0.6 * dt * Math.max(0, h - 1e-5)) / (h + 3e-3)));
  s.solid -= dissolved;
  s.base += dissolved;
  const co2aq = (s.carbon / s.volume) * ((h * h) / (h * h + K1 * h + K1 * K2));
  const out = Math.min(s.carbon, Math.max(0, co2aq - CO2_SAT) * s.volume * (1 - Math.exp(-0.7 * dt)));
  s.carbon -= out;
  s.co2 += out * L_PER_MOL * 1000;
  s.co2Rate += ((out * L_PER_MOL * 1000) / dt - s.co2Rate) * Math.min(1, dt * 4);
  s.rebound *= Math.exp(-dt / 90);
  s.stimulus = (s.stimulus || 0) * Math.exp(-dt / 60);
  // The tablet needs time: about 90 % of the pumps are blocked after two simulated hours (120 s).
  s.block = (s.block || 0) + (0.92 * (s.blocking || 0) - (s.block || 0)) * (1 - Math.exp(-dt / 45));
  const secreted = SECRETION[p.secretion] * (1 + 1.5 * s.rebound + 9 * s.stimulus) * (1 - s.block) * dt * (s.volume < MAX_VOLUME ? 1 : 0);
  s.acid += secreted;
  s.volume += secreted / 0.155; // parietal secretion is about 0.155 mol/L HCl
  s.ph = solvePh(s);
  const target = Math.min(1, Math.max(0, (3.6 - s.ph) / 2.4));
  s.irritation += (target - s.irritation) * (1 - Math.exp(-dt / (target > s.irritation ? 12 : 16)));
  if (s.t >= s.nextSample) {
    s.nextSample += 1;
    s.history.push({ t: Math.round(s.t), ph: +s.ph.toFixed(2), irritation: Math.round(s.irritation * 100) });
    if (s.history.length > 240) s.history.shift();
  }
}
const STOPS = [[1, 214, 32, 38], [2, 232, 66, 40], [3, 244, 128, 42], [4, 250, 184, 60], [5.5, 240, 218, 90], [7, 126, 196, 96], [8.5, 62, 150, 170]];
/** Universal-indicator style colour for a pH, as [r, g, b] 0..1. */
export function phColor(ph) {
  let i = 0;
  while (i < STOPS.length - 2 && ph > STOPS[i + 1][0]) i++;
  const a = STOPS[i], b = STOPS[i + 1], f = Math.min(1, Math.max(0, (ph - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => (a[k] + (b[k] - a[k]) * f) / 255);
}
