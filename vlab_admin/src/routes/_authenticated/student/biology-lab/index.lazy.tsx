import { createLazyFileRoute, useSearch } from '@tanstack/react-router'
import { LabPage } from '@/features/biology/LabPage'

/** /student/biology-lab[?view=<section>&id=<item>&disease=<id>] */
const HumanLabPage = () => <LabPage lab='human' search={useSearch({ from: '/_authenticated/student/biology-lab' })} />

export const Route = createLazyFileRoute('/_authenticated/student/biology-lab/')({ component: HumanLabPage })
