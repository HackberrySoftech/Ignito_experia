/** Every entry of the microscopic library: bacteria, viruses, fungi, parasites, blood cells and other cells. */
import { BACTERIA } from "./bacteria.js";
import { BLOOD, CELLS } from "./bloodCells.js";
import { FUNGI } from "./fungi.js";
import { PARASITES } from "./parasites.js";
import { VIRUSES } from "./viruses.js";
import { structuresOf } from "./structures.js";

const RANKS = ["domain", "kingdom", "phylum", "class_name", "order_name", "family"];
export const ORGANISMS = [...BACTERIA, ...VIRUSES, ...FUNGI, ...PARASITES, ...BLOOD, ...CELLS].map((o, i) => {
  const [genus, ...rest] = o.name.split(" ");
  const species = o.tax && rest.length && !/species|\(/.test(o.name) ? { genus, species: rest.join(" ") } : o.tax ? { genus: genus === "Dermatophytes" ? null : genus, species: null } : null;
  return { ...o, order: i + 1, structures: structuresOf(o), taxonomy: o.tax ? { ...Object.fromEntries(RANKS.map((r, k) => [r, o.tax[k] ?? null])), ...species } : null };
});
export const findOrganism = (slug) => ORGANISMS.find((o) => o.slug === slug) || null;
