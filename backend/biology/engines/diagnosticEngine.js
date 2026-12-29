/** Antibiotic susceptibility, ELISA and agglutination with synthetic values. Breakpoints here are invented for teaching. */

// ---- Kirby-Bauer disc diffusion ----
/** Zone breakpoints in mm: susceptible at or above s, resistant at or below r. Teaching values, not clinical ones. */
export const ANTIBIOTICS = {
  ampicillin: { name: "Ampicillin", code: "AMP", s: 17, r: 13, cls: "Beta-lactam", target: "Cell wall" },
  cefotaxime: { name: "Cefotaxime", code: "CTX", s: 26, r: 22, cls: "Cephalosporin", target: "Cell wall" },
  ciprofloxacin: { name: "Ciprofloxacin", code: "CIP", s: 24, r: 20, cls: "Fluoroquinolone", target: "DNA gyrase" },
  gentamicin: { name: "Gentamicin", code: "GEN", s: 18, r: 14, cls: "Aminoglycoside", target: "Ribosome (30S)" },
  tetracycline: { name: "Tetracycline", code: "TET", s: 15, r: 11, cls: "Tetracycline", target: "Ribosome (30S)" },
  meropenem: { name: "Meropenem", code: "MEM", s: 23, r: 19, cls: "Carbapenem", target: "Cell wall" },
};
export const STRAINS = {
  wild: { name: "Strain W: no acquired resistance", zones: { ampicillin: 21, cefotaxime: 31, ciprofloxacin: 33, gentamicin: 22, tetracycline: 22, meropenem: 31 }, mechanism: "No acquired resistance." },
  esbl: { name: "Strain E", zones: { ampicillin: 6, cefotaxime: 13, ciprofloxacin: 27, gentamicin: 20, tetracycline: 9, meropenem: 29 }, mechanism: "Pattern of an extended-spectrum beta-lactamase: penicillins and cephalosporins fail, carbapenems still work." },
  gyrase: { name: "Strain G", zones: { ampicillin: 19, cefotaxime: 29, ciprofloxacin: 9, gentamicin: 21, tetracycline: 20, meropenem: 30 }, mechanism: "Pattern of a changed DNA gyrase: only the fluoroquinolone fails." },
  multi: { name: "Strain M", zones: { ampicillin: 6, cefotaxime: 9, ciprofloxacin: 8, gentamicin: 15, tetracycline: 8, meropenem: 17 }, mechanism: "Resistant to most classes, including the carbapenem. A reference laboratory would confirm a carbapenemase." },
};
export const DISC = 6; // mm
export const interpret = (mm, drug) => { const a = ANTIBIOTICS[drug]; return mm >= a.s ? "S" : mm <= a.r ? "R" : "I"; };
export const WORD = { S: "Susceptible", I: "Intermediate", R: "Resistant" };
/** A heavy inoculum shrinks zones and a light one widens them; thick agar shrinks them too. */
export const zone = (strain, drug, p) => { const z = STRAINS[strain].zones[drug]; return z <= DISC ? DISC : Math.max(DISC, +(z * (1 - 0.16 * Math.log2(p.inoculum)) * (1 - 0.055 * (p.depth - 4))).toFixed(1)); };
export const ast = {
  defaults: { strain: "wild", inoculum: 1, depth: 4 },
  create: () => ({ discs: [], hours: 0, incubating: false, measured: {}, events: {} }),
  step(sim, p, dt) {
    if (!sim.incubating) return;
    sim.hours = Math.min(18, sim.hours + dt * 3);
    if (sim.hours >= 18) { sim.incubating = false; sim.events.incubated = true; }
  },
};

// ---- ELISA ----
export const ELISA_STEPS = [
  { id: "coat", title: "Coat with capture antibody", text: "The antibody sticks to the plastic of each well." },
  { id: "sample", title: "Add samples and standards", text: "Antigen binds to the capture antibody." },
  { id: "wash1", title: "Wash", text: "Unbound material is removed. Poor washing gives a high background.", wash: true },
  { id: "detect", title: "Add enzyme-linked antibody", text: "The second antibody binds another site of the antigen." },
  { id: "wash2", title: "Wash again", text: "Free enzyme must go, or every well would turn yellow.", wash: true },
  { id: "substrate", title: "Add substrate", text: "The enzyme makes a coloured product. More antigen gives more colour." },
  { id: "read", title: "Stop and read", text: "Acid stops the reaction. A plate reader measures absorbance at 450 nm." },
];
export const STANDARDS = [0, 15.6, 31.3, 62.5, 125, 250, 500, 1000]; // pg/mL
export const ELISA_SAMPLES = { P1: 8, P2: 95, P3: 340, P4: 720 };
export const elisa = {
  defaults: { washes: 3, cutoff: 50 },
  create: () => ({ step: 0, progress: 0, running: false, events: {} }),
  /** Four-parameter logistic curve plus background from weak washing. */
  od: (c, p) => { const bg = 0.05 + 1.1 * Math.exp(-1.15 * p.washes); return bg + (2.9 - bg) * (c / (c + 260)); },
  /** Reads a concentration from the curve. */
  concentration: (od, p) => { const bg = 0.05 + 1.1 * Math.exp(-1.15 * p.washes), f = Math.min(0.999, Math.max(0, (od - bg) / (2.9 - bg))); return (260 * f) / (1 - f); },
  start(sim) { if (sim.running || sim.step >= ELISA_STEPS.length) return false; sim.running = true; sim.progress = 0; return true; },
  step(sim, p, dt) {
    if (!sim.running) return null;
    sim.progress += dt / 2.2;
    if (sim.progress < 1) return null;
    const s = ELISA_STEPS[sim.step];
    sim.running = false; sim.progress = 0; sim.step += 1; sim.events[s.id] = true;
    return s;
  },
};

// ---- Agglutination: blood group and antibody titre ----
export const GROUPS = { A: ["A"], B: ["B"], AB: ["A", "B"], O: [] };
export const agglutination = {
  defaults: { group: "A", rh: true, titre: 160 },
  create: () => ({ drops: {}, mixed: 0, tubes: 0, events: {} }),
  reacts: (serum, p) => (serum === "D" ? Boolean(p.rh) : GROUPS[p.group].includes(serum)),
  /** Serum diluted 1:20, 1:40 … ; clumping is seen up to the titre. */
  dilutions: [20, 40, 80, 160, 320, 640, 1280],
  positive: (dilution, p) => dilution <= p.titre,
  step(sim, _p, dt) {
    if (Object.keys(sim.drops).length === 3 && sim.mixed < 1) { sim.mixed = Math.min(1, sim.mixed + dt / 3); if (sim.mixed >= 1) sim.events.typed = true; }
    if (sim.tubes > 0 && sim.tubes < 1) { sim.tubes = Math.min(1, sim.tubes + dt / 4); if (sim.tubes >= 1) sim.events.titre = true; }
  },
};
