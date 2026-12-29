import { createLazyFileRoute, useSearch } from '@tanstack/react-router'
import MathLab from '@/features/math-lab'

/** /student/math-lab[?sim=<id>|view=experiments&category=<id>&q=<text>]: 3D linear algebra, probability, statistics and queuing theory. */
const MathLabPage = () => <MathLab search={useSearch({ from: '/_authenticated/student/math-lab' })} />

export const Route = createLazyFileRoute('/_authenticated/student/math-lab/')({ component: MathLabPage })
