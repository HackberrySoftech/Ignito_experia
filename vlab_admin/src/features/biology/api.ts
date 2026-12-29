import { apiRequest } from '@/lib/apiClient'

export interface SavedSession { id: string; moduleId: string; name: string; updatedAt: string; local?: boolean }
export interface SessionState { params: Record<string, unknown>; sim: Record<string, unknown>; log: { t: number; text: string; kind: string }[] }

/**
 * Sessions are stored on the server. If the server has no biology table yet (503) or an older API (404),
 * they are kept in this browser instead, and the interface says so.
 */
const KEY = 'biology-lab-sessions'
type LocalRow = SavedSession & { state: SessionState }
const readLocal = (): LocalRow[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }
const writeLocal = (rows: LocalRow[]) => localStorage.setItem(KEY, JSON.stringify(rows))
const localList = () => readLocal().map(({ state: _state, ...s }) => ({ ...s, local: true }))
const unavailable = (e: unknown) => {
  const err = e as { status?: number; statusCode?: number; response?: { status?: number } }
  const status = err?.status ?? err?.statusCode ?? err?.response?.status
  return status === 503 || status === 404
}
const fromServer = (list: { id: number; moduleId: string; name: string; updatedAt: string }[]): SavedSession[] => list.map((s) => ({ ...s, id: String(s.id) }))

export const biologyApi = {
  async list(): Promise<{ sessions: SavedSession[]; localOnly: boolean }> {
    try {
      const res = await apiRequest('/biology/sessions')
      return { sessions: [...fromServer(res.sessions), ...localList()], localOnly: false }
    } catch (e) {
      if (!unavailable(e)) throw e
      return { sessions: localList(), localOnly: true }
    }
  },
  async save(moduleId: string, name: string, state: SessionState): Promise<{ local: boolean }> {
    try {
      await apiRequest('/biology/sessions', { method: 'POST', body: { moduleId, name, state } as unknown as BodyInit })
      return { local: false }
    } catch (e) {
      if (!unavailable(e)) throw e
      const rows = readLocal().filter((r) => r.name.toLowerCase() !== name.toLowerCase())
      writeLocal([{ id: `local-${Date.now()}`, moduleId, name, updatedAt: new Date().toISOString(), state }, ...rows].slice(0, 20))
      return { local: true }
    }
  },
  async load(s: SavedSession): Promise<SessionState> {
    if (s.local) {
      const row = readLocal().find((r) => r.id === s.id)
      if (!row) throw new Error('This session is no longer stored in this browser.')
      return row.state
    }
    return (await apiRequest(`/biology/sessions/${s.id}`)).session.state
  },
  async remove(s: SavedSession) {
    if (s.local) writeLocal(readLocal().filter((r) => r.id !== s.id))
    else await apiRequest(`/biology/sessions/${s.id}`, { method: 'DELETE' })
  },
}
