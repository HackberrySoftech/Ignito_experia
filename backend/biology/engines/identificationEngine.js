/** Biochemical panel, 16S-style sequence comparison. Results are typical textbook reactions of synthetic isolates. */
export const TESTS = {
  gram: { name: "Gram stain", pos: "Violet", neg: "Pink", text: "Separates bacteria by wall type.", colors: ["#54278f", "#d6456b"] },
  catalase: { name: "Catalase", pos: "Bubbles", neg: "No bubbles", text: "Catalase splits hydrogen peroxide into water and oxygen gas.", colors: ["#e8f4fb", "#e8eef0"] },
  coagulase: { name: "Coagulase", pos: "Plasma clots", neg: "Stays liquid", text: "Coagulase turns fibrinogen into fibrin.", colors: ["#e6c36a", "#f3e2b0"] },
  oxidase: { name: "Oxidase", pos: "Dark purple", neg: "No colour", text: "Detects cytochrome c oxidase.", colors: ["#3a1f6e", "#eceae6"] },
  lactose: { name: "Lactose fermentation", pos: "Yellow, gas", neg: "Red", text: "Acid from lactose changes the pH indicator.", colors: ["#efcf3f", "#d8434d"] },
  indole: { name: "Indole", pos: "Red ring", neg: "Yellow ring", text: "Tryptophan is split to indole, which gives a red ring with Kovacs reagent.", colors: ["#c22a3a", "#ead77a"] },
  citrate: { name: "Citrate", pos: "Blue", neg: "Green", text: "Growth on citrate alone makes the medium alkaline.", colors: ["#2a62b8", "#4d9a55"] },
  urease: { name: "Urease", pos: "Bright pink", neg: "Yellow", text: "Urease splits urea to ammonia and raises pH.", colors: ["#e0418c", "#ecd58a"] },
  h2s: { name: "H₂S", pos: "Black", neg: "No black", text: "Hydrogen sulfide forms black iron sulfide.", colors: ["#1f1d1c", "#e4b98a"] },
  motility: { name: "Motility", pos: "Cloud spreads", neg: "Growth on the line", text: "Motile cells swim away from the stab line.", colors: ["#d9cfa8", "#efe7cb"] },
  esculin: { name: "Bile esculin", pos: "Dark brown", neg: "Unchanged", text: "Bacteria that grow in bile and split esculin turn the medium dark brown.", colors: ["#2b1c14", "#d8c48e"] },
};
// Order: gram, catalase, coagulase, oxidase, lactose, indole, citrate, urease, h2s, motility, esculin
const R = {};
R["staphylococcus-epidermidis"] = "++--v--+---"; R["streptococcus-pyogenes"] = "+---+------"; R["enterococcus-faecalis"] = "+---+-----+";
R["escherichia-coli"] = "-+--++---+-"; R["salmonella-enterica"] = "-+----+-++-"; R["shigella-dysenteriae"] = "-+---------"; R["pseudomonas-aeruginosa"] = "-+-+--+--+-";
R["proteus"] = "-+----v+++-"; R["klebsiella"] = "-+--+-++--+"; R["vibrio-cholerae"] = "-+-+-+v--+-"; R["helicobacter-pylori"] = "-+-+---+-+-"; R["listeria-monocytogenes"] = "++--+----++";
R["staphylococcus-aureus"] = "+++-+-v+---";
export const NAMES = { "staphylococcus-aureus": "Staphylococcus aureus", "staphylococcus-epidermidis": "Staphylococcus epidermidis", "streptococcus-pyogenes": "Streptococcus pyogenes", "enterococcus-faecalis": "Enterococcus faecalis", "escherichia-coli": "Escherichia coli", "salmonella-enterica": "Salmonella enterica", "shigella-dysenteriae": "Shigella dysenteriae", "pseudomonas-aeruginosa": "Pseudomonas aeruginosa", proteus: "Proteus mirabilis", klebsiella: "Klebsiella pneumoniae", "vibrio-cholerae": "Vibrio cholerae", "helicobacter-pylori": "Helicobacter pylori", "listeria-monocytogenes": "Listeria monocytogenes" };
const KEYS = Object.keys(TESTS);
/** "+", "-" or "v" (variable between strains). */
export const reaction = (species, test) => R[species]?.[KEYS.indexOf(test)] ?? "-";
/** What a synthetic isolate shows: variable reactions are read as positive. */
export const result = (species, test) => (reaction(species, test) === "-" ? "-" : "+");
/** Species ranked by agreement with the results so far. `done` = { test: "+"|"-" }. */
export function match(done) {
  const tests = Object.keys(done);
  return Object.keys(R).map((id) => {
    const bad = tests.filter((t) => reaction(id, t) !== "v" && reaction(id, t) !== done[t]);
    return { id, name: NAMES[id], conflicts: bad, fit: tests.length ? (tests.length - bad.length) / tests.length : 0 };
  }).sort((a, b) => a.conflicts.length - b.conflicts.length || a.name.localeCompare(b.name));
}
export const UNKNOWN = Object.keys(R);
export const defaults = { isolate: "escherichia-coli" };
export const create = () => ({ done: {}, running: null, progress: 0, answer: null, events: {} });
export function startTest(sim, test) {
  if (!TESTS[test]) return "Unknown test.";
  if (sim.running) return "Wait until the current test is finished.";
  if (sim.done[test]) return `${TESTS[test].name} has already been read.`;
  sim.running = test; sim.progress = 0;
  return null;
}
export function step(sim, p, dt) {
  if (!sim.running) return null;
  sim.progress += dt / 1.8;
  if (sim.progress < 1) return null;
  const test = sim.running;
  sim.done = { ...sim.done, [test]: result(p.isolate, test) }; sim.running = null; sim.progress = 0;
  sim.events.test = true;
  if (Object.keys(sim.done).length >= 5) sim.events.tests5 = true;
  return test;
}

/** Synthetic 60-base marker sequences. They only imitate 16S rRNA genes and are not real database entries. */
const BASE = "AGAGTTTGATCCTGGCTCAGATTGAACGCTGGCGGCAGGCCTAACACATGCAAGTCGAAC";
const edit = (s, e) => { const a = [...s]; for (const [i, c] of e) a[i] = c; return a.join(""); };
export const REFERENCES = [
  { id: "ref-ec", name: "Escherichia coli (synthetic reference)", seq: BASE },
  { id: "ref-se", name: "Salmonella enterica (synthetic reference)", seq: edit(BASE, [[22, "C"], [41, "T"]]) },
  { id: "ref-pa", name: "Pseudomonas aeruginosa (synthetic reference)", seq: edit(BASE, [[18, "G"], [22, "C"], [33, "T"], [41, "T"], [47, "G"], [55, "T"]]) },
  { id: "ref-sa", name: "Staphylococcus aureus (synthetic reference)", seq: edit(BASE, [[14, "T"], [20, "G"], [21, "A"], [25, "G"], [33, "T"], [38, "A"], [39, "T"], [44, "C"], [50, "T"], [56, "G"]]) },
  { id: "ref-bs", name: "Bacillus subtilis (synthetic reference)", seq: edit(BASE, [[14, "T"], [20, "G"], [21, "A"], [25, "G"], [33, "T"], [38, "G"], [44, "C"], [51, "G"], [57, "T"]]) },
];
export const SAMPLES = { s1: { name: "Sample 1", seq: edit(BASE, [[30, "T"]]) }, s2: { name: "Sample 2", seq: edit(REFERENCES[3].seq, [[5, "C"]]) }, s3: { name: "Sample 3", seq: edit(REFERENCES[2].seq, [[10, "A"], [44, "A"]]) } };
export const identity = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] === b[i]) n++; return (100 * n) / a.length; };
export const search = (seq) => REFERENCES.map((r) => ({ ...r, identity: identity(seq, r.seq) })).sort((a, b) => b.identity - a.identity);
