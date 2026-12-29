import { createFileRoute } from '@tanstack/react-router'

type ChemistrySearch = { view?: string; experiment?: string; report?: string; saved?: string; element?: string; category?: string; sim?: string }
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

export const Route = createFileRoute('/_authenticated/student/chemistry')({
  validateSearch: (s: Record<string, unknown>): ChemistrySearch => ({
    view: text(s.view), experiment: text(s.experiment), report: text(s.report), saved: text(s.saved) ?? (typeof s.saved === 'number' ? String(s.saved) : undefined), element: text(s.element), category: text(s.category), sim: text(s.sim),
  }),
})
