/** Which simulations a user may open: the shared catalogue with the owner's availability settings on top. */
import { useEffect, useState } from 'react'
import type { Subject } from './registry'
import { useAuthStore } from '@/stores/auth-store'
import { DEFINITIONS, SUBJECT_LIST } from './registry'
import { scienceApi, type SimSetting } from './api'

export function useSimSettings() {
  const [settings, setSettings] = useState<Record<string, SimSetting> | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    scienceApi.settings().then((s) => live && setSettings(s)).catch((e) => {
      // Availability is an owner override on top of the catalogue: if it cannot be read, every
      // catalogue experiment stays visible (the documented default) and the reason is shown.
      if (live) { setSettings({}); setError(e?.message || 'Could not load experiment availability') }
    })
    return () => { live = false }
  }, [])
  return { settings, error }
}

export function canPreview(role?: string | null) {
  return Boolean(role) && !/student/i.test(String(role))
}

/** Simulations of one subject this user may open, and the categories that have any. */
export function useSimulations(subject: Subject) {
  const { settings, error } = useSimSettings(), preview = canPreview(useAuthStore((s) => s.auth.user?.role))
  const all = SUBJECT_LIST.find((s) => s.id === subject)!.categories
  const list = DEFINITIONS.filter((d) => d.subject === subject && (preview || settings?.[d.id]?.isActive !== false))
    .map((d) => ({ ...d, summary: settings?.[d.id]?.description || d.summary, inactive: settings?.[d.id]?.isActive === false, categoryName: all.find((c) => c.id === d.category)?.name ?? '' }))
  const categories = all.map((c) => ({ ...c, count: list.filter((d) => d.category === c.id).length })).filter((c) => c.count)
  return { ready: Boolean(settings), error, list, categories }
}
