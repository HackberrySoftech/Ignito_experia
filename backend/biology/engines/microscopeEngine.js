/** Compound microscope: field of view, focus, light and contrast. Values follow optics and are simplified for teaching. */
export const FIELD_NUMBER = 20; // mm, eyepiece field stop
/** Depth of field is widened at high power so focusing with a mouse is possible. `na` sets brightness and resolution. */
export const OBJECTIVES = [
  { power: 4, name: "4× scanning", na: 0.1, depth: 40, color: "#d9434b" },
  { power: 10, name: "10× low power", na: 0.25, depth: 14, color: "#e6b93a" },
  { power: 40, name: "40× high dry", na: 0.65, depth: 4, color: "#3f86d6" },
  { power: 100, name: "100× oil immersion", na: 1.25, depth: 1.5, color: "#e9edf0", oil: true },
];
export const RANGE = 120; // µm the stage can move above or below focus
export const TRAVEL = 1500; // µm from the slide centre
export const defaults = { objective: 4, eyepiece: 10, lamp: 0.6, iris: 0.6, contrast: 1, zoom: 1, marks: true };
export const create = () => ({ slide: null, z: 85, x: 0, y: 0, oil: false, captures: [], events: {} });

export const objective = (power) => OBJECTIVES.find((o) => o.power === Number(power)) || OBJECTIVES[0];
export const totalMagnification = (p) => p.objective * p.eyepiece;
/** Width of the visible field in µm. A stronger eyepiece narrows it. */
export const fieldOfView = (p) => (FIELD_NUMBER * 1000 / p.objective) * (10 / p.eyepiece) ;
/** Smallest visible detail in µm (Abbe, green light), larger when the iris is closed. */
export const resolution = (p) => (0.61 * 0.55) / (objective(p.objective).na * (0.55 + 0.45 * p.iris));

/** What the eye sees now. */
export function view(sim, p) {
  const o = objective(p.objective), depth = o.depth * (1.5 - 0.7 * p.iris), off = Math.abs(sim.z);
  const dry = Boolean(o.oil && !sim.oil); // without oil, light bends away and the image stays soft
  const defocus = Math.max(0, off - depth / 2) / depth;
  const blur = Math.min(24, defocus * 3.2) + (dry ? 3 : 0) + (!o.oil && sim.oil && o.power === 40 ? 2 : 0);
  const light = p.lamp * (0.35 + 0.65 * p.iris) * (o.power >= 40 ? 0.82 : 1) * (dry ? 0.7 : 1);
  const brightness = 0.12 + 1.5 * light;
  const contrast = p.contrast * (1.25 - 0.45 * p.iris);
  const focus = blur < 0.6 ? "In focus" : defocus < 1.5 && !dry ? "Almost in focus" : dry && defocus < 0.5 ? "Needs oil" : "Out of focus";
  return { fieldUm: fieldOfView(p), total: totalMagnification(p), blur, brightness, contrast, focus, sharp: blur < 0.6, dry, light: brightness < 0.5 ? "Too dark" : brightness > 1.45 ? "Too bright" : "Good" };
}
const clamp = (v, r) => Math.max(-r, Math.min(r, v));
export function focusBy(sim, d) { sim.z = clamp(sim.z + d, RANGE); return sim.z; }
export function moveBy(sim, dx, dy) { sim.x = clamp(sim.x + dx, TRAVEL); sim.y = clamp(sim.y + dy, TRAVEL); }
/** A new slide starts out of focus, as on a real stage. Lenses are parfocal, so changing them keeps the focus close. */
export function placeSlide(sim, slug) { sim.slide = slug; sim.x = 0; sim.y = 0; sim.z = 60; sim.oil = false; }
export function capture(sim, p, note = "") {
  const v = view(sim, p), shot = { slide: sim.slide, magnification: v.total, fieldUm: Math.round(v.fieldUm), focus: v.focus, x: Math.round(sim.x), y: Math.round(sim.y), note: String(note).slice(0, 500) };
  sim.captures = [...sim.captures, shot].slice(-20);
  return shot;
}
export const step = () => undefined;
