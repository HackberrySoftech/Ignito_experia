/** Culture media and the colonies expected on them. Virtual plates only; no culture instructions. */
export const MEDIA = {
  nutrient: { name: "Nutrient agar", type: "General purpose", color: "#ead9a8", text: "Grows many undemanding bacteria. It shows natural pigment." },
  blood: { name: "Blood agar", type: "Enriched and differential", color: "#a5161f", text: "Contains 5 % blood. Shows alpha, beta or gamma haemolysis." },
  chocolate: { name: "Chocolate agar", type: "Enriched", color: "#6b3b22", text: "Heated blood releases nutrients for demanding bacteria such as Neisseria." },
  macconkey: { name: "MacConkey agar", type: "Selective and differential", color: "#d9919b", text: "Bile salts stop most Gram-positives. Lactose fermenters turn pink." },
  mannitol: { name: "Mannitol salt agar", type: "Selective and differential", color: "#e2696f", text: "7.5 % salt selects staphylococci. S. aureus ferments mannitol and turns the medium yellow." },
  emb: { name: "EMB agar", type: "Selective and differential", color: "#6e2f45", text: "Dyes stop Gram-positives. E. coli shows a green metallic sheen." },
  sabouraud: { name: "Sabouraud agar", type: "Selective for fungi", color: "#ecdcb0", text: "Low pH and high sugar favour fungi over bacteria." },
};
const N = null;
/** isolate → medium → colony { c colour, s size mm, f form, z change of medium around it, text } or null for no growth. */
export const ISOLATES = {
  "staphylococcus-aureus": { name: "Isolate A: Staphylococcus aureus", grow: { nutrient: ["#e3b13f", 3, "round", N, "Golden, round, smooth colonies"], blood: ["#e8cf8a", 3, "round", "#dca06f", "Cream colonies with clear beta-haemolysis"], chocolate: ["#e3c06a", 2.6, "round", N, "Cream-gold colonies"], macconkey: N, mannitol: ["#f0cf3c", 2.6, "round", "#f0d84a", "Yellow colonies, medium turns yellow"], emb: N, sabouraud: N } },
  "staphylococcus-epidermidis": { name: "Isolate B: Staphylococcus epidermidis", grow: { nutrient: ["#f5f3ea", 2.4, "round", N, "White, round, smooth colonies"], blood: ["#f1ede2", 2.4, "round", N, "White colonies, no haemolysis"], chocolate: ["#efe9db", 2.2, "round", N, "White colonies"], macconkey: N, mannitol: ["#f3c9cb", 2, "round", N, "Small pink colonies, medium stays red"], emb: N, sabouraud: N } },
  "escherichia-coli": { name: "Isolate C: Escherichia coli", grow: { nutrient: ["#e9e6d6", 3, "round", N, "Grey-white moist colonies"], blood: ["#cfc6bb", 3.2, "round", N, "Large grey colonies"], chocolate: ["#cbbfae", 3, "round", N, "Large grey colonies"], macconkey: ["#c02a55", 3, "round", "#c96a80", "Pink colonies: lactose fermented"], mannitol: N, emb: ["#2f7a5c", 3, "round", N, "Dark colonies with green metallic sheen"], sabouraud: N } },
  "salmonella-enterica": { name: "Isolate D: Salmonella enterica", grow: { nutrient: ["#e4e2d8", 2.8, "round", N, "Grey-white smooth colonies"], blood: ["#c9c1b8", 2.8, "round", N, "Grey colonies"], chocolate: ["#c4b9ab", 2.8, "round", N, "Grey colonies"], macconkey: ["#efe3c8", 2.6, "round", N, "Colourless colonies: lactose not fermented"], mannitol: N, emb: ["#d9c5cf", 2.6, "round", N, "Colourless colonies, no sheen"], sabouraud: N } },
  "pseudomonas-aeruginosa": { name: "Isolate E: Pseudomonas aeruginosa", grow: { nutrient: ["#6fae9b", 3.6, "spreading", "#a8d2b8", "Flat blue-green colonies, pigment spreads into the agar"], blood: ["#7d8f88", 3.8, "spreading", "#a0654e", "Grey-green metallic colonies with haemolysis"], chocolate: ["#7f9088", 3.6, "spreading", N, "Grey-green colonies"], macconkey: ["#cfd0a6", 3.2, "spreading", N, "Colourless to greenish: lactose not fermented"], mannitol: N, emb: ["#c9b4c0", 3, "spreading", N, "Colourless spreading colonies"], sabouraud: N } },
  "streptococcus-pyogenes": { name: "Isolate F: Streptococcus pyogenes", grow: { nutrient: N, blood: ["#e9dfd2", 1, "pinpoint", "#e6b98a", "Pinpoint colonies with wide clear beta-haemolysis"], chocolate: ["#ded1bd", 1, "pinpoint", N, "Tiny grey colonies"], macconkey: N, mannitol: N, emb: N, sabouraud: N } },
  "streptococcus-pneumoniae": { name: "Isolate G: Streptococcus pneumoniae", grow: { nutrient: N, blood: ["#c9c8a8", 1.4, "dimpled", "#7a7a3a", "Small dimpled colonies with green alpha-haemolysis"], chocolate: ["#c8c2a6", 1.4, "dimpled", N, "Small dimpled colonies"], macconkey: N, mannitol: N, emb: N, sabouraud: N } },
  "neisseria-meningitidis": { name: "Isolate H: Neisseria meningitidis", grow: { nutrient: N, blood: ["#c3bab2", 1.8, "round", N, "Grey, round, translucent colonies"], chocolate: ["#cfc3b4", 2.2, "round", N, "Grey, glistening colonies, grow well"], macconkey: N, mannitol: N, emb: N, sabouraud: N } },
  "candida-albicans": { name: "Isolate I: Candida albicans", grow: { nutrient: ["#f3efdf", 1.8, "round", N, "Small cream colonies"], blood: ["#f0eadb", 1.8, "star", N, "Small white colonies with foot-like edges"], chocolate: ["#eee6d4", 1.8, "round", N, "Small cream colonies"], macconkey: N, mannitol: N, emb: N, sabouraud: ["#faf6ea", 3.2, "round", N, "Cream, pasty colonies that smell of yeast"] } },
  "aspergillus-niger": { name: "Isolate J: Aspergillus niger", grow: { nutrient: ["#6a655a", 7, "fuzzy", N, "Thin mould growth"], blood: ["#4c4740", 7, "fuzzy", N, "Mould growth"], chocolate: ["#4c4740", 7, "fuzzy", N, "Mould growth"], macconkey: N, mannitol: N, emb: N, sabouraud: ["#23201c", 14, "fuzzy", "#f2ecd2", "White mould covered with black spores"] } },
};
export const HOURS = { bacteria: 24, fungi: 72 };
export const defaults = { medium: "blood", isolate: "staphylococcus-aureus" };
export const create = () => ({ streaked: false, incubating: false, hours: 0, seen: {}, events: {} });
export function colony(isolate, medium) {
  const g = ISOLATES[isolate]?.grow[medium];
  return g ? { color: g[0], size: g[1], form: g[2], zone: g[3], text: g[4] } : null;
}
export const target = (p) => (["candida-albicans", "aspergillus-niger"].includes(p.isolate) ? HOURS.fungi : HOURS.bacteria);
/** 0..1 colony size: visible after about 8 h of 24 h. */
export const growth = (sim, p) => { const f = sim.hours / target(p); return Math.max(0, Math.min(1, (f - 0.3) / 0.7)); };
export function step(sim, p, dt) {
  if (!sim.incubating) return;
  sim.hours = Math.min(target(p), sim.hours + (dt * target(p)) / 6);
  if (sim.hours >= target(p)) { sim.incubating = false; sim.events.incubated = true; sim.seen = { ...sim.seen, [`${p.isolate}|${p.medium}`]: true }; if (Object.keys(sim.seen).length > 1) sim.events.compared = true; if (Object.keys(sim.seen).length > 3) sim.events.compared4 = true; }
}
