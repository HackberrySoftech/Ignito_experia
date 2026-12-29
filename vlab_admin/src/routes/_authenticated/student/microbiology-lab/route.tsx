import { createFileRoute } from '@tanstack/react-router'
import { biologySearch } from '@/features/biology/search'

export const Route = createFileRoute('/_authenticated/student/microbiology-lab')({ validateSearch: biologySearch })
