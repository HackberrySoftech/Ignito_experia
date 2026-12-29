/** Mitosis timeline. `t` runs 0..1; stage lengths are chosen for viewing, not to scale. */
export const STAGES = [
  { id: "interphase", name: "Interphase", from: 0, text: "DNA is copied. The nucleus is intact and chromosomes are not visible." },
  { id: "prophase", name: "Prophase", from: 0.16, text: "Chromosomes condense, each as two sister chromatids. The spindle begins to form." },
  { id: "metaphase", name: "Metaphase", from: 0.36, text: "The nuclear envelope has gone. Chromosomes line up at the equator, held by spindle fibres." },
  { id: "anaphase", name: "Anaphase", from: 0.54, text: "Sister chromatids separate and are pulled to opposite poles." },
  { id: "telophase", name: "Telophase", from: 0.72, text: "Two nuclei form as the chromosomes uncoil." },
  { id: "cytokinesis", name: "Cytokinesis", from: 0.86, text: "The cytoplasm divides, giving two genetically identical daughter cells." },
];
export const defaults = { mode: "animal", part: null, playing: false, seek: 0 };
export const create = () => ({ t: 0 });
export const stageAt = (t) => STAGES.filter((s) => t >= s.from).at(-1);
export function step(s, p, dt) { if (p.mode === "division" && p.playing) s.t = Math.min(1, s.t + dt / 24); }
const ramp = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
export const mitosis = (t) => ({
  condensed: ramp(t, 0.14, 0.32) * (1 - ramp(t, 0.8, 0.95)), envelope: 1 - ramp(t, 0.26, 0.36) + ramp(t, 0.74, 0.86),
  spindle: ramp(t, 0.2, 0.38) * (1 - ramp(t, 0.74, 0.84)), aligned: ramp(t, 0.3, 0.46), split: ramp(t, 0.54, 0.74), cleavage: ramp(t, 0.72, 0.98),
});
