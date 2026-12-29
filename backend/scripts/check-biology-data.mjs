/** Checks that every reference between the Biology Lab data files points to something that exists. */
import { ORGANISMS } from "../biology/data/organisms.js";
import { ORGANS, DISEASES } from "../biology/data/anatomy.js";
import { INFECTIONS } from "../biology/data/infections.js";
import { BODY_SYSTEMS, CATEGORIES, LEVELS, TOPICS } from "../biology/data/core.js";
import { STAINS } from "../biology/data/staining.js";
import { SPECIMENS } from "../biology/data/specimens.js";
import { LAB_EXPERIMENTS, TEMPLATES } from "../biology/data/experiments.js";
import { INSTRUMENTS, findTool } from "../biology/data/instruments.js";
import { MODULES } from "../biology/data/modules.js";
import { PROCEDURES, EXAMINATIONS } from "../biology/data/operations.js";
import { CASES } from "../biology/data/cases.js";
import { SMEARS } from "../biology/engines/bloodCellEngine.js";
import { ISOLATES, MEDIA } from "../biology/engines/cultureEngine.js";

export function checkBiologyData() {
  const errors = [], need = (ok, m) => { if (!ok) errors.push(m); };
  const set = (l, k = "slug") => { const s = new Set(l.map((x) => x[k])); need(s.size === l.length, `duplicate ${k} in a list of ${l.length}`); return s; };
  const org = set(ORGANISMS), organs = set(ORGANS, "id"), cats = set(CATEGORIES), levels = set(LEVELS), systems = set(BODY_SYSTEMS), topics = set(TOPICS), spec = set(SPECIMENS), exp = set(LAB_EXPERIMENTS), mods = set(MODULES, "id"), stains = set(STAINS), tmpl = set(TEMPLATES), dis = new Set([...set(DISEASES, "id"), ...set(INFECTIONS)]);
  set(LAB_EXPERIMENTS, "code"); set(INSTRUMENTS, "id"); set(CASES, "id");
  for (const c of CATEGORIES) need(!c.parent || cats.has(c.parent), `category ${c.slug} parent`);
  for (const o of ORGANISMS) { need(cats.has(o.category), `${o.slug} category ${o.category}`); need(levels.has(o.level), `${o.slug} level`); o.diseases.forEach((d) => need(dis.has(d), `${o.slug} disease ${d}`)); need(o.structures.length > 0, `${o.slug} structures`); }
  for (const o of ORGANS) need(systems.has(o.system), `${o.id} system ${o.system}`);
  for (const b of BODY_SYSTEMS) { b.organs.forEach((o) => need(organs.has(o), `${b.slug} organ ${o}`)); need(b.organs.length || ORGANS.some((o) => o.system === b.slug), `${b.slug} has no organ`); }
  for (const d of DISEASES) need(organs.has(d.organ), `${d.id} organ`);
  for (const s of STAINS) s.specimens.forEach((x) => need(org.has(x), `${s.slug} specimen ${x}`));
  for (const s of SPECIMENS) { need(!s.organism || org.has(s.organism), `${s.slug} organism`); need(!s.stain || stains.has(s.stain), `${s.slug} stain`); need(!s.field.smear || SMEARS[s.field.smear], `${s.slug} smear`); (s.field.mix || []).forEach((x) => need(org.has(x), `${s.slug} mix ${x}`)); }
  for (const t of TOPICS) { need(cats.has(t.category), `${t.slug} category`); for (const l of t.links) { const pool = { organism: org, organ: organs, exp, op: mods, staining: stains, library: cats }[l.view]; need(pool ? pool.has(l.id) : !l.id, `${t.slug} link ${l.view}:${l.id}`); } }
  for (const e of LAB_EXPERIMENTS) {
    need(e.slug.length <= 40, `${e.slug} slug too long to save`); need(cats.has(e.category), `${e.slug} category ${e.category}`); need(levels.has(e.level), `${e.slug} level`); need(tmpl.has(e.type), `${e.slug} type ${e.type}`); need(e.steps.length > 1, `${e.slug} steps`);
    e.organisms.forEach((x) => need(org.has(x), `${e.slug} organism ${x}`)); e.instruments.forEach((x) => need(findTool(x), `${e.slug} instrument ${x}`));
    const c = e.config; (c.specimens || []).forEach((x) => need(spec.has(x), `${e.slug} specimen ${x}`)); (c.organisms || []).forEach((x) => need(org.has(x), `${e.slug} model ${x}`)); (c.diseases || []).forEach((x) => need(DISEASES.some((d) => d.id === x), `${e.slug} disease ${x}`));
    if (Array.isArray(c.isolates)) c.isolates.forEach((x) => need(ISOLATES[x], `${e.slug} isolate ${x}`)); if (c.medium && e.type === "culture") need(MEDIA[c.medium], `${e.slug} medium`); if (c.module) need(mods.has(c.module), `${e.slug} module`); if (c.set) need(CASES.some((x) => x.set === c.set), `${e.slug} cases`);
  }
  for (const m of MODULES) { need(organs.has(m.organ) || ["cell", "arm"].includes(m.organ), `${m.id} organ ${m.organ}`); if (m.kind === "operation") for (const s of PROCEDURES[m.id] || [{}]) { need(findTool(s.tool), `${m.id} tool ${s.tool}`); if (m.examination) need(ORGANS.find((o) => o.id === m.organ)?.structures.some((x) => x.name === s.target && x.at), `${m.id} target ${s.target}`); } }
  for (const [k, x] of Object.entries(EXAMINATIONS)) { need(mods.has(k), k); need(!x.disease || DISEASES.some((d) => d.id === x.disease), `${k} disease`); for (const id of [x.cured, x.mole, x.section, x.rhythm?.from, x.rhythm?.cured].filter(Boolean)) need(PROCEDURES[k].some((s) => s.id === id), `${k} step ${id}`); }
  for (const i of INSTRUMENTS) { need(i.components?.length, `${i.id} components`); need(ORGANS.find((o) => o.id === i.demo.organ)?.structures.some((x) => x.name === i.demo.target && x.at), `${i.id} demo target`); }
  for (const c of CASES) for (const e of c.evidence) { const [k, a, b] = e.kind.split(":"); need(({ stain: () => stains.has(a) && org.has(b), culture: () => !a || (ISOLATES[a] && MEDIA[b]), blood: () => SMEARS[a], slide: () => spec.has(a), organ: () => DISEASES.some((d) => d.id === a), organism: () => org.has(a), biochem: () => org.has(a), ast: () => a, talk: () => 1, image: () => 1 })[k]?.(), `case ${c.id} evidence ${e.kind}`); }
  return { errors, counts: { organisms: org.size, organs: organs.size, systems: systems.size, diseases: dis.size, categories: cats.size, topics: topics.size, specimens: spec.size, experiments: exp.size, instruments: INSTRUMENTS.length, templates: tmpl.size, cases: CASES.length } };
}
if (process.argv[1]?.endsWith("check-biology-data.mjs")) {
  const { errors, counts } = checkBiologyData();
  console.log(counts); errors.forEach((e) => console.error("✗", e));
  process.exitCode = errors.length ? 1 : 0;
}
