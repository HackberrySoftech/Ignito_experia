/** Starting, resetting, saving and restoring an experiment, operation or laboratory tool. */
import { findModule } from '@biology/data/modules.js'
import { biologyApi, type SavedSession, type SessionState } from './api'
import type { LabModule } from './experiments/run'
import { bio, runtime, type LogEntry } from './store'
import type { View } from './types'

let pending: { id: string; state: SessionState } | null = null

const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
export function startRun(id: string, module: LabModule, title: string) {
  const saved = pending?.id === id ? pending.state : null
  pending = null
  runtime.sim = { ...module.engine.create(), ...(saved ? copy(saved.sim) : {}) }
  const log = (saved?.log ?? []) as LogEntry[]
  runtime.started = Date.now() - (log[log.length - 1]?.t ?? 0) * 1000
  bio().set({ run: { id, params: { ...copy(module.engine.defaults), ...(saved?.params ?? {}) } }, playing: !(saved && !module.guided && findModule(id)?.kind !== 'tool'), speed: 1, tool: null, structure: null, log })
  bio().addLog(saved ? `Saved session restored.${bio().playing ? '' : ' Press Play to continue.'}` : `${title} started`)
}
export async function saveRun(name: string) {
  const { run, log } = bio()
  if (!run || !runtime.sim) throw new Error('Nothing is running.')
  return biologyApi.save(run.id, name, copy({ params: run.params, sim: runtime.sim, log: log.slice(-60) }))
}
/** Page that shows an activity. */
export const viewOf = (id: string): [View, string?] => {
  const kind = findModule(id)?.kind
  return kind === 'tool' ? [id === 'microscope' ? 'microscope' : 'staining'] : [kind === 'operation' ? 'operations' : 'experiments', id]
}
export async function restoreRun(s: SavedSession) {
  pending = { id: s.moduleId, state: await biologyApi.load(s) }
  bio().go(...viewOf(s.moduleId))
}
