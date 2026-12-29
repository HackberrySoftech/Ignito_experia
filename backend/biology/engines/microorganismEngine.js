/** Classification helpers shared by the catalogue, the staining laboratory and the microscope. */
import { ORGANISMS } from "../data/organisms.js";

/** Traits that decide how a bacterium takes a stain, from its model parameters. */
export { stainTraits } from "./stainingEngine.js";
/** Entries that share the most with one organism: same category first, then form and wall type. */
export function related(o, list = ORGANISMS, n = 6) {
  const score = (x) => (x.category === o.category ? 3 : 0) + (x.type === o.type ? 1 : 0) + (x.model?.form && x.model.form === o.model?.form ? 1 : 0) + (x.model?.wall && x.model.wall === o.model?.wall ? 1 : 0) + (x.diseases || []).filter((d) => (o.diseases || []).includes(d)).length * 2;
  return list.filter((x) => x.slug !== o.slug).map((x) => [score(x), x]).filter(([s]) => s > 1).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, x]) => x);
}
/** A model spec is valid when a builder exists for it. */
export const BUILDERS = ["bacterium", "virus", "fungus", "parasite", "blood", "cell"];
export const validModel = (m) => Boolean(m && BUILDERS.includes(m.builder));
