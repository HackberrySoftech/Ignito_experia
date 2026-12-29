import { createFileRoute } from '@tanstack/react-router'

type PhysicsSearch = { view?: string; category?: string; experiment?: string; q?: string }
const text = (v: unknown) => (typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : undefined)

export const Route = createFileRoute('/_authenticated/student/physics-lab')({
  validateSearch: (s: Record<string, unknown>): PhysicsSearch => ({ view: text(s.view), category: text(s.category), experiment: text(s.experiment), q: text(s.q) }),
})
