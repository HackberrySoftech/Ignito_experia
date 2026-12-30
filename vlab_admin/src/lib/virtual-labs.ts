/** Labs that only exist as browser simulations (backend/database/031_add_free_science_labs.mjs). Their code alone decides. */
const SIMULATION_LAB_CODES = new Map<string, string>([
  ['human-biology', '/student/biology-lab'],
  ['microbiology', '/student/microbiology-lab'],
  ['mathematica', '/student/math-lab'],
  ['chemistry-lab', '/student/chemistry'],
  ['physical-science-lab', '/student/physics-lab'],
])

/** Simulation page of a lab code, or null when the code alone does not prove that it is a simulation. */
export function getSimulationRouteByCode(code: unknown): string | null {
  const key = String(code ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-')
  return SIMULATION_LAB_CODES.get(key) ?? null
}

/** Resolves browser-based 3D virtual lab routes (Physics, Chemistry, Mathematics & Biology) from DB lab rows or built-in entries. */
export function getVirtualLabRoute(lab: any): string | null {
  if (!lab) return null
  // Whatever runtime or task definition the Owner panel saved for these labs, there is no desktop to open.
  const byCode = getSimulationRouteByCode(lab.labCode || lab.LabCode || lab.id || lab.labId || lab.LabId)
  if (byCode) return byCode

  const id = String(lab.id || lab.labId || lab.LabId || lab.labCode || lab.LabCode || lab._id || '').toLowerCase()
  const title = String(lab.title || lab.name || lab.Title || '').toLowerCase()
  const kind = String(lab.kind || '').toLowerCase()
  const runtime = String(lab.runtimeType || lab.RuntimeType || lab.runtime?.type || '').toLowerCase()
  const hasTaskDef = Boolean(String(lab.taskDefinition || lab.TaskDefinition || '').trim())
  const normalized = `${id} ${title}`

  // Mathematics first. Labs created in the Owner panel default to runtime "ide", so a maths lab without a
  // task definition is the simulation lab: it has no container to open. Maths labs with a container keep it.
  const isScience = /physic|chem/.test(normalized)
  if (
    kind === 'mathematics-virtual' ||
    id === 'mathematics-virtual-lab' ||
    (['', 'ide', 'browser'].includes(runtime) && !hasTaskDef && !isScience && /\bmath(s|ematics?|ematical|ematica)?\b/.test(normalized))
  ) {
    return '/student/math-lab'
  }

  // Microbiology lab without a container: its own laboratory, separate from Human Biology.
  if (['', 'ide', 'browser'].includes(runtime) && !hasTaskDef && /\bmicro[\s_-]*biology\b/.test(normalized)) {
    return '/student/microbiology-lab'
  }

  // Biology lab without a container. Same rule as isBiologyVirtualRow in backend/biology/services/catalogue.js.
  if (
    kind === 'biology-virtual' ||
    id === 'biology-virtual-lab' ||
    (['', 'ide', 'browser'].includes(runtime) && !hasTaskDef && /\bbiology\b/.test(normalized))
  ) {
    return '/student/biology-lab'
  }

  if (
    kind === 'physics-virtual' ||
    id === 'physics-virtual-lab' ||
    id === 'physics-lab' ||
    ((id.includes('physics') || id.includes('physical') || title.includes('physics') || title.includes('physical')) &&
      (runtime === 'browser' || !hasTaskDef || id.includes('physics') || id.includes('physical')))
  ) {
    return '/student/physics-lab'
  }

  if (
    kind === 'chemistry-virtual' ||
    id === 'chemistry-virtual-lab' ||
    id === 'chemistry-lab' ||
    ((id.includes('chemistry') || /\bchem\b/.test(normalized) || title.includes('chemistry')) &&
      (runtime === 'browser' || !hasTaskDef || id.includes('chemistry') || /\bchem\b/.test(id)))
  ) {
    return '/student/chemistry'
  }

  return null
}

export function isSimulationOnlyLab(lab: any): boolean {
  if (!lab) return false
  const runtime = String(lab.runtimeType || lab.RuntimeType || lab.runtime?.type || '').toLowerCase()
  return runtime === 'browser' || Boolean(getVirtualLabRoute(lab))
}
