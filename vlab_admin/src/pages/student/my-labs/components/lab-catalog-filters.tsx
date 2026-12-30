import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { LabLevelInfo } from '@/stores/labStore'
import type { Lab } from '../types'

export interface LabCatalogFilterState {
  levels: string[]
  category: string
  kind: string
}

export const EMPTY_CATALOG_FILTERS: LabCatalogFilterState = { levels: [], category: 'all', kind: 'all' }

const KIND_OPTIONS = [
  { value: 'all', label: 'All lab types' },
  { value: 'container', label: 'Hands-on environment' },
  { value: 'aws-console', label: 'Cloud console' },
]

/** Free for the student: set FREE by the Owner, or a built-in virtual lab (no tokens either). */
export const isFreeCatalogLab = (lab: Lab) => Boolean(lab.isFree) || String(lab.kind || '').endsWith('-virtual')

/** Moves the groups that contain a free lab to the front; the order is otherwise kept (stable sort). */
export function freeLabGroupsFirst<T extends { labs: Lab[] }>(groups: T[]): T[] {
  const rank = (g: T) => (g.labs.some(isFreeCatalogLab) ? 0 : 1)
  return [...groups].sort((a, b) => rank(a) - rank(b))
}

/** Filters (level multi-select, category, kind), hides retired labs, sorts free labs first, then by level order and title. */
export function applyCatalogFilters<T extends Lab>(labs: T[], filters: LabCatalogFilterState): T[] {
  return labs
    .filter((l) => String(l.catalogStatus || '').toLowerCase() !== 'retired')
    .filter((l) => !filters.levels.length || filters.levels.includes(String(l.level)))
    .filter((l) => {
      if (filters.category === 'all') return true
      if (filters.category === '__uncategorized__') return l.categoryId == null && !l.categoryName
      return String(l.categoryName || l.category || '') === filters.category
    })
    .filter((l) => filters.kind === 'all' || String(l.kind || 'container') === filters.kind)
    .sort(
      (a, b) =>
        Number(isFreeCatalogLab(b)) - Number(isFreeCatalogLab(a)) ||
        (Number(a.levelOrder) || 99) - (Number(b.levelOrder) || 99) ||
        String(a.title || a.name || '').localeCompare(String(b.title || b.name || ''))
    )
}

interface Props {
  labs: Lab[]
  levels: Record<string, LabLevelInfo>
  value: LabCatalogFilterState
  onChange: (next: LabCatalogFilterState) => void
  hideCategorySelect?: boolean
}

export function LabCatalogFilters({ labs, levels, value, onChange, hideCategorySelect = false }: Props) {
  const levelEntries = Object.entries(levels).sort(([, a], [, b]) => a.order - b.order)
  const categories = Array.from(
    new Set(
      labs
        .map((l) => (l.categoryName || (l.categoryId != null ? l.category : '') || '').trim())
        .filter(Boolean)
    )
  ).sort()
  const hasUncategorized = labs.some((l) => l.categoryId == null && !l.categoryName)
  const hasAwsLabs = labs.some((l) => l.kind === 'aws-console')
  const isFiltered = value.levels.length > 0 || (!hideCategorySelect && value.category !== 'all') || value.kind !== 'all'

  const toggleLevel = (key: string) =>
    onChange({
      ...value,
      levels: value.levels.includes(key) ? value.levels.filter((l) => l !== key) : [...value.levels, key],
    })

  return (
    <div className='mb-6 flex flex-wrap items-center gap-3'>
      {levelEntries.length > 0 && (
        <div className='flex flex-wrap items-center gap-1.5' role='group' aria-label='Filter by level'>
          <span className='text-xs font-semibold text-muted-foreground mr-1'>Level</span>
          {levelEntries.map(([key, info]) => {
            const active = value.levels.includes(key)
            return (
              <button
                key={key}
                type='button'
                aria-pressed={active}
                title={info.description}
                onClick={() => toggleLevel(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-red-500 bg-red-500 text-white'
                    : 'border-border bg-white text-slate-600 hover:border-slate-400 dark:bg-card dark:text-slate-300'
                }`}
              >
                {info.label}
              </button>
            )
          })}
        </div>
      )}

      {!hideCategorySelect && (categories.length > 0 || hasUncategorized) && (
        <Select value={value.category} onValueChange={(category) => onChange({ ...value, category })}>
          <SelectTrigger className='h-8 w-[190px] text-xs' aria-label='Filter by category'>
            <SelectValue placeholder='Category' />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='all'>All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
            {hasUncategorized && (
              <SelectItem value='__uncategorized__'>Uncategorized</SelectItem>
            )}
          </SelectContent>
        </Select>
      )}

      {hasAwsLabs && (
        <Select value={value.kind} onValueChange={(kind) => onChange({ ...value, kind })}>
          <SelectTrigger className='h-8 w-[190px] text-xs' aria-label='Filter by lab type'>
            <SelectValue placeholder='Lab type' />
          </SelectTrigger>
          <SelectContent>
            {KIND_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {isFiltered && (
        <button
          type='button'
          onClick={() => onChange(EMPTY_CATALOG_FILTERS)}
          className='text-xs font-semibold text-red-600 hover:underline'
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
