/** Differential and simple stains: the colour of each cell part after every stage. */
const CLEAR = "#e9ecea";
/** traits: { gram: pos|neg|myco|none, spore, capsule } */
export const METHODS = {
  gram: [
    { id: "smear", title: "Fixed smear", reagent: null, text: "Heat fixing holds the cells on the slide." },
    { id: "primary", title: "Crystal violet", reagent: "#5b2a91", text: "Every cell takes up the violet dye." },
    { id: "mordant", title: "Gram's iodine", reagent: "#7a4a1e", text: "Iodine and dye join into large complexes inside the wall." },
    { id: "decolour", title: "Alcohol or acetone", reagent: "#dfe9f0", text: "Alcohol shrinks the thick Gram-positive wall and traps the dye. It dissolves the Gram-negative outer membrane, and the dye washes out." },
    { id: "counter", title: "Safranin", reagent: "#d0344f", text: "Colourless Gram-negative cells turn pink. Gram-positive cells stay violet." },
  ],
  "acid-fast": [
    { id: "smear", title: "Fixed smear", reagent: null, text: "Heat fixing holds the cells on the slide." },
    { id: "primary", title: "Carbol fuchsin with heat", reagent: "#c2184b", text: "Heat and phenol drive the red dye through the waxy wall." },
    { id: "decolour", title: "Acid-alcohol", reagent: "#e6eef2", text: "Acid-alcohol removes the dye from all cells except those with mycolic acids." },
    { id: "counter", title: "Methylene blue", reagent: "#2a5fb8", text: "Cells that lost the red dye turn blue." },
  ],
  simple: [
    { id: "smear", title: "Fixed smear", reagent: null, text: "Unstained cells have almost no contrast." },
    { id: "primary", title: "Methylene blue", reagent: "#2a5fb8", text: "The positive dye binds to the negative cell surface. Size, shape and arrangement can now be seen." },
  ],
  negative: [
    { id: "smear", title: "Living cells in a drop", reagent: null, text: "The cells are not fixed, so they keep their true size." },
    { id: "primary", title: "Nigrosin or India ink", reagent: "#15181c", text: "The negative dye is repelled by the cell. The background turns dark and the cells stay clear." },
  ],
  endospore: [
    { id: "smear", title: "Fixed smear", reagent: null, text: "Spores do not take up ordinary stains." },
    { id: "primary", title: "Malachite green with steam", reagent: "#0f8f6a", text: "Steam opens the spore coat and the green dye enters." },
    { id: "decolour", title: "Water", reagent: "#dff1f5", text: "Water washes the dye out of the cells but not out of the spores." },
    { id: "counter", title: "Safranin", reagent: "#d0344f", text: "Vegetative cells turn pink-red. Spores stay green." },
  ],
  capsule: [
    { id: "smear", title: "Air-dried smear", reagent: null, text: "No heat is used, because heat shrinks the capsule." },
    { id: "primary", title: "Crystal violet", reagent: "#5b2a91", text: "Cell and capsule both take up the violet dye." },
    { id: "decolour", title: "Copper sulfate 20 %", reagent: "#6fb2df", text: "Copper sulfate washes the capsule and leaves it pale blue. The cell stays dark violet." },
  ],
};
const VIOLET = "#54278f", PINK = "#d6456b", RED = "#c81d4e", BLUE = "#3566b8", GREEN = "#0c8a63";
/** Colours after stage `n` (0 = smear). `spore`/`capsule` are null when the specimen has none. */
export function appearance(method, n, t) {
  const id = METHODS[method]?.[n]?.id, a = { cell: CLEAR, edge: "#b9c2c0", spore: t.spore ? "#f7faf9" : null, capsule: null, background: "#f8f7f2" };
  const set = (cell, edge = cell) => { a.cell = cell; a.edge = edge; };
  if (!id || id === "smear") return a;
  if (method === "gram") {
    const keeps = t.gram === "pos" || t.gram === "myco";
    if (id === "primary") set(VIOLET); else if (id === "mordant") set("#3f1c73");
    else if (keeps) set(t.gram === "myco" ? "#7d5aa8" : VIOLET); else set(id === "decolour" ? CLEAR : PINK, id === "decolour" ? "#b9c2c0" : PINK);
  } else if (method === "acid-fast") {
    if (id === "primary" || t.gram === "myco") set(RED); else if (id === "decolour") set(CLEAR, "#b9c2c0"); else set(BLUE);
    if (id === "counter") a.background = "#e4ecf5";
  } else if (method === "simple") set(BLUE);
  else if (method === "negative") { set("#fbfbf8"); a.background = "#24282e"; a.capsule = t.capsule ? "#f1f3f0" : null; }
  else if (method === "endospore") {
    if (t.spore) a.spore = GREEN;
    if (id === "primary") set("#3fa585"); else if (id === "decolour") set(CLEAR, "#b9c2c0"); else set(PINK);
  } else if (method === "capsule") {
    set(VIOLET); if (t.capsule) a.capsule = id === "primary" ? "#8d6cc0" : "#a9d3ee";
    a.background = id === "primary" ? "#efeaf5" : "#e4eef6";
  }
  return a;
}
export function conclusion(method, t) {
  if (method === "gram") return t.gram === "pos" ? "Violet: Gram-positive" : t.gram === "neg" ? "Pink: Gram-negative" : t.gram === "myco" ? "Weak violet: the waxy wall takes Gram stain poorly. Use an acid-fast stain." : "Cells too thin or without a wall for Gram stain";
  if (method === "acid-fast") return t.gram === "myco" ? "Red on blue: acid-fast" : "Blue: not acid-fast";
  if (method === "endospore") return t.spore ? "Green spores in pink cells: spore former" : "Only pink cells: no spores";
  if (method === "capsule") return t.capsule ? "Pale halo round violet cells: capsule present" : "No halo: no capsule";
  if (method === "negative") return t.capsule ? "Clear cells with a wide halo on a dark field: capsule present" : "Clear cells on a dark field";
  return "All cells blue: read size, shape and arrangement";
}
export const SECONDS = 2.6;
export const defaults = { method: "gram", specimen: null };
export const create = () => ({ stage: 0, progress: 0, running: false, events: {} });
export const stages = (method) => METHODS[method] || METHODS.gram;
export const finished = (sim, p) => sim.stage >= stages(p.method).length - 1 && !sim.running;
export function nextStage(sim, p) {
  if (sim.running) return "Wait until the current reagent has acted.";
  if (finished(sim, p)) return "The stain is complete. Reset to start again.";
  sim.running = true; sim.progress = 0;
  return null;
}
/** Applies a chosen reagent. Only the next one in the sequence is accepted. */
export function applyReagent(sim, p, id) {
  const want = stages(p.method)[sim.stage + 1];
  if (want && !sim.running && id !== want.id) return `${stages(p.method).find((s) => s.id === id)?.title ?? "This reagent"} comes at another point. Next is ${want.title}.`;
  return nextStage(sim, p);
}
export function step(sim, p, dt) {
  if (!sim.running) return null;
  sim.progress = Math.min(1, sim.progress + dt / SECONDS);
  if (sim.progress < 1) return null;
  sim.running = false; sim.stage += 1;
  sim.events[`stage-${sim.stage}`] = true;
  if (finished(sim, p)) sim.events.stained = true;
  return stages(p.method)[sim.stage];
}
/** Traits that decide how a bacterium takes a stain, from its model parameters. */
export const stainTraits = (model) => ({ gram: ({ pos: "pos", neg: "neg", myco: "myco" })[model?.wall] ?? "none", spore: model?.spore || null, capsule: Boolean(model?.capsule && model.capsule >= 0.1) });
