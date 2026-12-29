import { createFileRoute } from '@tanstack/react-router'

type MathSearch = { view?: 'experiments'; sim?: string; category?: string; q?: string }
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

export const Route = createFileRoute('/_authenticated/student/math-lab')({
  validateSearch: (s: Record<string, unknown>): MathSearch => ({ view: s.view === 'experiments' ? 'experiments' : undefined, sim: text(s.sim), category: text(s.category), q: typeof s.q === 'number' ? String(s.q) : text(s.q) }),
})
