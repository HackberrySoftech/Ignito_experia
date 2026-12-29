/** The Biology Virtual Laboratory card of the main vLab catalogue. Runs in the browser (Three.js/WebGL): no containers and no tokens. */
export const BIOLOGY_LAB_ID = "biology-virtual-lab";

export const biologyCatalogLabs = () => [
  {
    id: BIOLOGY_LAB_ID,
    labCode: BIOLOGY_LAB_ID,
    title: "Biology Virtual Laboratory",
    category: "Biology",
    categoryId: null,
    categoryName: null,
    description:
      "Interactive 3D biology and medical laboratory: explore the human body and its organs, compare healthy and diseased tissue, run physiology experiments and practise guided surgical procedures with virtual instruments.",
    durationMinutes: null,
    complexity: "Beginner",
    kind: "biology-virtual",
    status: "active",
    runtimeType: "browser",
  },
];

/** True when the database already has a biology simulation lab row (then the built-in card is not added). Same rule as getVirtualLabRoute in vlab_admin/src/lib/virtual-labs.ts: a biology lab without a container. */
export const isBiologyVirtualRow = (l) => {
  const id = String(l.labCode || l.id || "").toLowerCase();
  const name = `${id} ${String(l.title || "").toLowerCase()}`;
  const runtime = String(l.runtimeType || "").toLowerCase();
  const hasTaskDef = Boolean(String(l.taskDefinition || "").trim());
  return id === BIOLOGY_LAB_ID || String(l.kind || "").toLowerCase() === "biology-virtual" || (["", "ide", "browser"].includes(runtime) && !hasTaskDef && /\bbiology\b/.test(name));
};
