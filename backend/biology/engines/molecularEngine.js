/** Molecular biology concepts: DNA extraction, PCR, gel electrophoresis, gene expression, central dogma, gene transfer. */

// ---- DNA extraction (concept) ----
export const EXTRACTION = [
  { id: "collect", title: "Collect the cells", text: "Spin the harmless sample so the cells gather at the bottom.", reagent: "Centrifuge", note: "The liquid above the pellet is removed." },
  { id: "lyse", title: "Break the cells open", text: "Detergent dissolves membranes and enzymes digest proteins.", reagent: "Lysis buffer", note: "DNA, RNA and protein are now free in solution." },
  { id: "bind", title: "Bind the DNA", text: "At high salt, DNA sticks to a silica membrane.", reagent: "Binding buffer", note: "Proteins and other molecules flow through." },
  { id: "wash", title: "Wash", text: "Alcohol buffer removes salt and protein. DNA stays on the silica.", reagent: "Wash buffer", note: "Purity rises with each wash." },
  { id: "elute", title: "Release the DNA", text: "With little salt, DNA dissolves again and leaves the membrane.", reagent: "Elution buffer", note: "Clean DNA is ready for PCR." },
];
export const extraction = {
  defaults: { washes: 2, sample: "bacteria" },
  create: () => ({ step: 0, progress: 0, running: false, events: {} }),
  start(sim) { if (sim.running || sim.step >= EXTRACTION.length) return false; sim.running = true; sim.progress = 0; return true; },
  step(sim, p, dt) {
    if (!sim.running) return null;
    sim.progress += dt / 3;
    if (sim.progress < 1) return null;
    const done = EXTRACTION[sim.step];
    sim.running = false; sim.progress = 0; sim.step += 1; sim.events[done.id] = true;
    return done;
  },
  /** Photometer reading: yield (ng/µL) and A260/A280. More washes: purer, slightly less DNA. */
  result: (p) => ({ yield: Math.round((p.sample === "plant" ? 70 : p.sample === "blood" ? 55 : 95) * 0.93 ** p.washes), purity: +(1.8 - (p.sample === "plant" ? 0.55 : 0.42) * 0.38 ** p.washes).toFixed(2) }),
};

// ---- PCR ----
export const pcr = {
  defaults: { anneal: 58, primerTm: 60, cycles: 30, copies: 100, seconds: 30, length: 500 },
  create: () => ({ cycle: 0, phase: "ready", t: 0, temp: 25, copies: null, history: [], running: false, events: {} }),
  /** Fraction of strands copied per cycle, from annealing temperature, extension time and reagent limits. */
  efficiency(p, copies = 0) {
    const d = p.anneal - (p.primerTm - 3), bind = d > 0 ? Math.exp(-((d / 4.5) ** 2)) : Math.max(0.6, 1 + d / 60);
    const extend = Math.min(1, (p.seconds * 60) / p.length);
    return 0.97 * bind * extend * (1 / (1 + copies / 4e10));
  },
  /** Below the best temperature primers also bind elsewhere. */
  specificity: (p) => { const d = p.primerTm - 5 - p.anneal; return d <= 0 ? 1 : Math.max(0.1, 1 - d / 18); },
  step(sim, p, dt) {
    if (!sim.running) return null;
    if (sim.copies === null) { sim.copies = p.copies; sim.phase = "denature"; sim.t = 0; }
    const goal = { denature: 95, anneal: p.anneal, extend: 72 }[sim.phase];
    sim.temp += (goal - sim.temp) * (1 - Math.exp(-dt * 5));
    sim.t += dt;
    const long = sim.cycle < 3 ? 2.2 : 0.16; // first cycles are shown slowly
    if (sim.t < long) return null;
    sim.t = 0; sim.events[sim.phase] = true;
    if (sim.phase === "denature") sim.phase = "anneal";
    else if (sim.phase === "anneal") sim.phase = "extend";
    else {
      sim.copies *= 1 + pcr.efficiency(p, sim.copies); sim.cycle += 1; sim.phase = "denature";
      sim.history.push({ cycle: sim.cycle, copies: +Math.log10(sim.copies).toFixed(3), signal: +(sim.copies / (sim.copies + 3e9)).toFixed(4) });
      if (sim.cycle >= 3) sim.events.cycle3 = true;
      if (sim.cycle >= p.cycles) { sim.running = false; sim.phase = "done"; sim.events.done = true; }
      return sim.cycle;
    }
    return null;
  },
  /** Cycle at which the signal crosses the threshold. */
  ct: (sim) => sim.history.find((h) => h.signal > 0.02)?.cycle ?? null,
};

// ---- Gel electrophoresis ----
export const LADDER = [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 750, 500, 250];
export const SAMPLES = {
  pcr: { name: "PCR product", bands: [500] }, plasmid: { name: "Plasmid cut once", bands: [4300] }, digest: { name: "Plasmid cut three times", bands: [2300, 1250, 750] }, unknown: { name: "Unknown fragment", bands: [1500] }, degraded: { name: "Degraded DNA", bands: [900], smear: true },
};
export const gel = {
  defaults: { agarose: 1, voltage: 100, lanes: ["pcr", "plasmid", "digest", "unknown"] },
  create: () => ({ loaded: false, running: false, minutes: 0, stained: false, events: {} }),
  /** Migration speed in cm per minute: small fragments and high voltage move faster, dense gels slow large ones more. */
  speed: (bp, p) => Math.max(0, ((p.voltage / 100) * 0.115 * (4.55 - Math.log10(bp))) / 1.55 * Math.exp(-0.32 * (p.agarose - 1) * Math.log10(bp / 100))),
  position: (bp, sim, p) => 0.6 + gel.speed(bp, p) * sim.minutes,
  /** Heat from high voltage blurs bands. */
  width: (sim, p) => 0.1 + sim.minutes * 0.0012 + Math.max(0, p.voltage - 120) * 0.0022,
  step(sim, p, dt) {
    if (!sim.running) return;
    sim.minutes += dt * 5;
    if (gel.position(100, sim, p) > 10 || sim.minutes > 120) { sim.running = false; sim.events.run = true; }
    if (sim.minutes > 30) sim.events.run = true;
  },
  /** Size read from distance, by interpolation on the ladder (log scale). */
  estimate(cm, sim, p) {
    const pts = LADDER.map((bp) => [gel.position(bp, sim, p), Math.log10(bp)]);
    for (let i = 1; i < pts.length; i++) if (cm <= pts[i][0]) { const [a, b] = [pts[i - 1], pts[i]], f = (cm - a[0]) / (b[0] - a[0] || 1); return Math.round(10 ** (a[1] + (b[1] - a[1]) * f)); }
    return LADDER[LADDER.length - 1];
  },
};

// ---- lac operon ----
export const lac = {
  defaults: { lactose: 0, glucose: 5, iptg: false, mutation: "none" },
  create: () => ({ t: 0, mrna: 0.02, enzyme: 0.02, inside: 0, history: [], next: 0, events: {} }),
  /** Promoter activity 0..1. Repressor is released by allolactose; CAP–cAMP needs low glucose. */
  activity(sim, p) {
    const inducer = p.iptg ? 1 : sim.inside, bound = p.mutation === "no-repressor" || p.mutation === "operator" ? 0 : 1 / (1 + (inducer / 0.15) ** 2);
    const cap = p.mutation === "no-cap" ? 0.05 : 1 / (1 + (p.glucose / 1.2) ** 2);
    return { repressor: bound, cap, rate: (1 - 0.985 * bound) * (0.06 + 0.94 * cap) };
  },
  step(sim, p, dt) {
    const h = Math.min(dt, 0.1) * 3; // simulated minutes
    sim.t += h;
    const target = (p.lactose / (p.lactose + 1)) * (0.25 + 0.75 * Math.min(1, sim.enzyme * 3)) * (1 - 0.7 * Math.min(1, p.glucose / 8));
    sim.inside += (target - sim.inside) * (1 - Math.exp(-h / 3));
    const a = lac.activity(sim, p);
    sim.mrna += (a.rate - sim.mrna) * (1 - Math.exp(-h / 2.5));
    sim.enzyme += (sim.mrna - sim.enzyme) * (1 - Math.exp(-h / 14));
    if (sim.enzyme > 0.5) sim.events.expressed = true;
    if (p.glucose > 3 && p.lactose > 3) sim.events.both = true;
    if (p.mutation !== "none") sim.events.mutant = true;
    if (sim.t >= sim.next) { sim.next = sim.t + 1; sim.history.push({ t: Math.round(sim.t), mrna: +(sim.mrna * 100).toFixed(1), enzyme: +(sim.enzyme * 100).toFixed(1) }); if (sim.history.length > 200) sim.history.shift(); }
  },
};

// ---- Central dogma ----
const CODE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG", B = "TCAG";
export const AMINO = { F: "Phe", L: "Leu", S: "Ser", Y: "Tyr", C: "Cys", W: "Trp", P: "Pro", H: "His", Q: "Gln", R: "Arg", I: "Ile", M: "Met", T: "Thr", N: "Asn", K: "Lys", V: "Val", A: "Ala", D: "Asp", E: "Glu", G: "Gly", "*": "Stop" };
export const clean = (dna) => String(dna || "").toUpperCase().replace(/[^ACGT]/g, "").slice(0, 60);
export const complement = (dna) => [...dna].map((c) => ({ A: "T", T: "A", G: "C", C: "G" })[c]).join("");
export const transcribe = (dna) => dna.replace(/T/g, "U");
/** Reads codons from the first ATG to a stop. */
export function translate(dna) {
  const start = dna.indexOf("ATG"), out = [];
  if (start < 0) return { start, protein: out };
  for (let i = start; i + 3 <= dna.length; i += 3) { const c = dna.slice(i, i + 3), a = CODE[B.indexOf(c[0]) * 16 + B.indexOf(c[1]) * 4 + B.indexOf(c[2])]; out.push({ codon: transcribe(c), amino: AMINO[a], letter: a, at: i }); if (a === "*") break; }
  return { start, protein: out };
}
/** Names the effect of a change on the protein. */
export function mutationEffect(before, after) {
  const a = translate(before).protein.map((x) => x.letter).join(""), b = translate(after).protein.map((x) => x.letter).join("");
  if (before === after) return "No change";
  if (before.length !== after.length) return (before.length - after.length) % 3 ? "Frameshift: every codon after the change is read differently" : "In-frame insertion or deletion";
  if (a === b) return "Silent: the protein is the same";
  return b.indexOf("*") >= 0 && (a.indexOf("*") < 0 || b.indexOf("*") < a.indexOf("*")) ? "Nonsense: an early stop codon shortens the protein" : "Missense: one amino acid is changed";
}
export const dogma = {
  defaults: { dna: "GCTATGGCTGAACGTTTCAAAGGCTGGTAACCA", original: "GCTATGGCTGAACGTTTCAAAGGCTGGTAACCA" },
  create: () => ({ stage: "dna", at: 0, running: false, events: {} }),
  step(sim, p, dt) {
    if (!sim.running) return;
    const end = sim.stage === "transcribe" ? p.dna.length : translate(p.dna).protein.length;
    sim.at += dt * (sim.stage === "transcribe" ? 7 : 1.3);
    if (sim.at >= end) { sim.at = end; sim.running = false; sim.events[sim.stage] = true; }
  },
};

// ---- Gene transfer between harmless model cells ----
export const transfer = {
  defaults: { mode: "conjugation", contact: 0.6, dnase: false, selection: false },
  create: () => ({ t: 0, donors: 500, recipients: 500, gained: 0, running: false, history: [], next: 0, events: {} }),
  step(sim, p, dt) {
    if (!sim.running) return;
    const h = Math.min(dt, 0.1) * 6; // minutes
    sim.t += h;
    const total = sim.donors + sim.recipients + sim.gained, crowd = Math.max(0, 1 - total / 8000), g = 0.028 * crowd;
    // DNase destroys free DNA, so it stops transformation only.
    const rate = { conjugation: 0.022 * p.contact * ((sim.donors + sim.gained) / total), transformation: p.dnase ? 0 : 0.006 * p.contact, transduction: 0.0045 * p.contact }[p.mode];
    const moved = sim.recipients * (1 - Math.exp(-rate * h));
    sim.recipients -= moved; sim.gained += moved;
    const kill = p.selection ? 0.09 : 0; // only recipients lack the gene
    sim.donors *= Math.exp(g * h); sim.gained *= Math.exp(g * h); sim.recipients *= Math.exp((g - kill) * h);
    if (sim.gained > 50) sim.events.gained = true;
    if (p.selection && sim.recipients < sim.gained * 0.1) sim.events.selected = true;
    if (p.dnase && sim.t > 20) sim.events.dnase = true;
    if (sim.t >= sim.next) { sim.next = sim.t + 3; sim.history.push({ t: Math.round(sim.t), donors: Math.round(sim.donors), recipients: Math.round(sim.recipients), gained: Math.round(sim.gained) }); if (sim.history.length > 200) sim.history.shift(); }
    if (sim.t > 300) sim.running = false;
  },
};
