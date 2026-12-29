import { createLazyFileRoute, useSearch } from '@tanstack/react-router'
import { LabPage } from '@/features/biology/LabPage'

/** /student/microbiology-lab[?view=<section>&id=<item>&disease=<id>] */
const MicroLabPage = () => <LabPage lab='micro' search={useSearch({ from: '/_authenticated/student/microbiology-lab' })} />

export const Route = createLazyFileRoute('/_authenticated/student/microbiology-lab/')({ component: MicroLabPage })
