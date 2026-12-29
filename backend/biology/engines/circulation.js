/** Cardiac output and its distribution. Resting and maximal organ flows (mL/min) are textbook averages. */
export const REGIONS = [
  { id: "brain", name: "Brain", rest: 750, max: 750 }, { id: "heart", name: "Heart muscle", rest: 250, max: 1000 },
  { id: "kidneys", name: "Kidneys", rest: 1100, max: 600 }, { id: "gut", name: "Liver & gut", rest: 1400, max: 600 },
  { id: "muscle", name: "Skeletal muscle", rest: 1200, max: 14000 }, { id: "skin", name: "Skin & other", rest: 800, max: 1050 },
];
export const VESSELS = {
  artery: { name: "Artery", pressure: "≈ 95 mmHg", speed: "≈ 20–40 cm/s", o2: "≈ 98 %", text: "Thick muscular and elastic wall. Carries blood away from the heart under high pressure." },
  capillary: { name: "Capillary", pressure: "≈ 15–35 mmHg", speed: "≈ 0.05 cm/s", o2: "98 → 75 %", text: "One cell thick. Red cells pass in single file, giving time for oxygen, carbon dioxide and nutrients to cross." },
  vein: { name: "Vein", pressure: "≈ 2–10 mmHg", speed: "≈ 10–15 cm/s", o2: "≈ 75 %", text: "Thin wall and wide lumen. Valves stop blood falling back towards the feet." },
};
export const defaults = { activity: 0, vessel: null, show: "both" };
export const create = () => ({ t: 0, activity: 0, beat: 0, flow: 0, history: [], nextSample: 0 });

export function haemodynamics(a) {
  const flows = REGIONS.map((r) => ({ ...r, flow: r.rest + (r.max - r.rest) * (r.id === "muscle" ? a ** 1.15 : a) }));
  const output = flows.reduce((x, r) => x + r.flow, 0) / 1000;
  const hr = 70 + 115 * a;
  const vo2 = 0.25 + 2.75 * a;
  const extraction = vo2 / (output * 0.2); // arterial O2 content 200 mL/L
  return { flows, output, hr, sv: (output * 1000) / hr, map: 93 + 14 * a, vo2, venousSat: Math.max(20, 98 * (1 - extraction)) };
}
export function step(s, p, dt) {
  s.t += dt;
  s.activity += (p.activity - s.activity) * (1 - Math.exp(-dt / 3));
  const h = haemodynamics(s.activity);
  s.beat = (s.beat + (dt * h.hr) / 60) % 1;
  s.flow += (dt * h.output) / 5.5; // 1 unit per second at rest
  if (s.t >= s.nextSample) {
    s.nextSample = s.t + 0.5;
    s.history.push({ t: +s.t.toFixed(1), output: +h.output.toFixed(2), hr: Math.round(h.hr) });
    if (s.history.length > 160) s.history.shift();
  }
}
