/** Blood smears: synthetic fields, red cell indices and the white cell differential. No patient data. */
export const WBC = ["neutrophil", "lymphocyte", "monocyte", "eosinophil", "basophil"];
/** Reference ranges for teaching (% of white cells). */
export const RANGES = { neutrophil: [40, 70], lymphocyte: [20, 40], monocyte: [2, 8], eosinophil: [1, 4], basophil: [0, 1] };
/** Synthetic samples: white cell share (%), white cells per nL, red cell indices, platelets per nL, abnormal red cells. */
export const SMEARS = {
  normal: { name: "Normal blood", diff: [60, 30, 6, 3, 1], wbc: 7, hb: 14.5, mcv: 89, rdw: 13, plt: 260, rbc: [["disc", 1]], note: "All values are within the reference range." },
  bacterial: { name: "Neutrophil-rich sample", diff: [84, 10, 5, 1, 0], wbc: 18, hb: 13.8, mcv: 88, rdw: 13, plt: 340, rbc: [["disc", 1]], note: "Neutrophilia: typical of bacterial infection." },
  viral: { name: "Lymphocyte-rich sample", diff: [30, 60, 8, 2, 0], wbc: 9, hb: 14, mcv: 88, rdw: 13, plt: 210, rbc: [["disc", 1]], note: "Lymphocytosis: seen in many viral infections." },
  parasitic: { name: "Eosinophil-rich sample", diff: [45, 27, 5, 22, 1], wbc: 11, hb: 12.8, mcv: 84, rdw: 14, plt: 280, rbc: [["disc", 1]], note: "Eosinophilia: worm infection or allergy." },
  iron: { name: "Small pale red cells", diff: [60, 30, 6, 3, 1], wbc: 6.5, hb: 8.4, mcv: 66, rdw: 19, plt: 420, rbc: [["hypochromic", 0.6], ["micro", 0.3], ["ellipse", 0.1]], note: "Microcytic hypochromic picture with high RDW: iron deficiency pattern." },
  megaloblastic: { name: "Large red cells", diff: [66, 26, 5, 2, 1], wbc: 3.8, hb: 8.9, mcv: 118, rdw: 20, plt: 130, rbc: [["macro", 0.75], ["disc", 0.25]], note: "Macrocytic picture with over-lobed neutrophils: B12 or folate deficiency pattern." },
  sickle: { name: "Sickle cells", diff: [66, 25, 6, 2, 1], wbc: 13, hb: 7.8, mcv: 86, rdw: 21, plt: 400, rbc: [["sickle", 0.28], ["target", 0.12], ["poly", 0.1], ["disc", 0.5]], note: "Sickle and target cells: sickle cell pattern. Haemoglobin analysis would confirm it." },
};
export const defaults = { sample: "normal", goal: 50 };
export const create = () => ({ counts: Object.fromEntries(WBC.map((k) => [k, 0])), index: 0, last: null, wrong: 0, events: {} });
/** Repeatable sequence of white cells for one sample. */
export function cellAt(sample, i) {
  const x = Math.sin((i + 1) * 127.1 + sample.length * 311.7) * 43758.5453, r = (x - Math.floor(x)) * 100, d = SMEARS[sample].diff;
  let sum = 0;
  for (let k = 0; k < WBC.length; k++) { sum += d[k]; if (r < sum) return WBC[k]; }
  return "neutrophil";
}
/** Student names the shown cell. The count uses the true type, so the differential stays correct. */
export function classify(sim, p, type) {
  const real = cellAt(p.sample, sim.index), ok = real === type;
  sim.last = { real, said: type, ok };
  if (!ok) { sim.wrong += 1; return sim.last; }
  sim.counts = { ...sim.counts, [real]: sim.counts[real] + 1 }; sim.index += 1;
  sim.events.classified = true;
  if (sim.index >= 10) sim.events.ten = true;
  if (sim.index >= p.goal) sim.events.goal = true;
  return sim.last;
}
export const total = (sim) => WBC.reduce((n, k) => n + sim.counts[k], 0);
export const percentages = (sim) => { const n = total(sim); return Object.fromEntries(WBC.map((k) => [k, n ? (100 * sim.counts[k]) / n : 0])); };
export const flag = (type, pct) => (pct < RANGES[type][0] ? "low" : pct > RANGES[type][1] ? "high" : "normal");
export const redCellClass = ({ mcv }) => (mcv < 80 ? "Microcytic" : mcv > 100 ? "Macrocytic" : "Normocytic");
export const step = () => undefined;
