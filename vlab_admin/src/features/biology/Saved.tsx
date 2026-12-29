/** Saved experiments: list, open, delete, and the dialog that saves the running one. */
import { useEffect, useState } from 'react'
import { FolderOpen, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { findModule } from '@biology/data/modules.js'
import { Section } from './components/ui'
import { useFlow } from './flow'
import { useExperiments, useLab } from './lab'
import { Meter } from './lessons'
import { FavouriteList, ProgressList } from './pages'
import { biologyApi, type SavedSession } from './api'
import { Button } from './components/ui'
import { Page } from './organs/Libraries'
import { restoreRun, saveRun } from './session'

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

export function SavedPage() {
  const [data, setData] = useState<{ sessions: SavedSession[]; localOnly: boolean } | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(''), [confirm, setConfirm] = useState('')
  const load = () => { setError(''); biologyApi.list().then(setData, (e) => setError(message(e))) }
  useEffect(load, [])
  const titles = useExperiments(), lab = useLab(), flow = useFlow()
  const totals = [{ name: 'Lessons', done: flow.lessons.filter((l) => l.state === 'done').length, total: flow.lessons.length }, { name: 'Experiments', done: flow.experiments.filter((e) => flow.stateOf(e.slug) === 'done').length, total: flow.experiments.length }]
  // The microscope is in both laboratories. Without published content only the bundled human activities can have been saved.
  const mine = (id: string) => id === 'microscope' || (id === 'staining-lab' ? lab === 'micro' : titles.data ? titles.data.items.some((e) => e.slug === id) : Boolean(titles.error) && lab === 'human'), sessions = data?.sessions.filter((s) => mine(s.moduleId)) ?? []
  const act = async (id: string, f: () => Promise<unknown>) => { setBusy(id); try { await f() } catch (e) { toast.error(message(e)) } finally { setBusy('') } }
  return (
    <Page title='My Progress' intro='See what you have finished, and return to your saved work and favourites.'>
      {flow.ready && <dl className='grid gap-3 sm:grid-cols-2'>{totals.map((t) => <div key={t.name} className='rounded-xl border border-slate-200 bg-white p-4'><div className='mb-2.5 flex items-baseline justify-between'><dt className='text-sm font-semibold text-slate-900'>{t.name}</dt><dd className='text-sm text-slate-700 tabular-nums'>{t.done} of {t.total} done</dd></div><Meter {...t} label={`${t.name} done`} /></div>)}</dl>}
      <Section title='Experiments you started'><ProgressList /></Section>
      <Section title='Favourites'><FavouriteList /></Section>
      <h2 className='!mb-2 text-sm font-semibold text-slate-900'>Saved sessions</h2>
      {error && <div className='rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900'>Your saved experiments could not be loaded. {error}<button type='button' onClick={load} className='ml-3 font-semibold underline'>Try again</button></div>}
      {!data && !error && <p className='text-sm text-slate-500'>Loading saved experiments…</p>}
      {data?.localOnly && <p className='rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900'>Sessions are being kept in this browser only. They will not appear on another device.</p>}
      {data && !sessions.length && <div className='rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600'>Nothing saved yet. Open an experiment and choose Save.</div>}
      {sessions.length > 0 && (
        <ul className='divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white'>
          {sessions.map((s) => (
            <li key={s.id} className='flex flex-wrap items-center gap-3 px-4 py-3'>
              <div className='min-w-0 flex-1'><p className='truncate text-sm font-semibold text-slate-900'>{s.name}</p><p className='text-xs text-slate-500'>{titles.data?.items.find((e) => e.slug === s.moduleId)?.title ?? findModule(s.moduleId)?.title ?? s.moduleId} · {new Date(s.updatedAt).toLocaleString()}{s.local && ' · this browser only'}</p></div>
              <Button disabled={!!busy} onClick={() => act(s.id, () => restoreRun(s))}><FolderOpen className='h-3.5 w-3.5' />{busy === s.id ? 'Opening…' : 'Open'}</Button>
              {confirm === s.id ? <Button tone='danger' disabled={!!busy} onClick={() => act(s.id, async () => { await biologyApi.remove(s); setConfirm(''); toast.success('Session deleted'); load() })}>Confirm delete</Button>
                : <Button tone='plain' title={`Delete ${s.name}`} onClick={() => setConfirm(s.id)}><Trash2 className='h-3.5 w-3.5' />Delete</Button>}
            </li>
          ))}
        </ul>
      )}
    </Page>
  )
}

export function SaveDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const [name, setName] = useState(`${title}, ${new Date().toLocaleDateString()}`.slice(0, 100)), [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try { const r = await saveRun(name.trim()); toast.success(r.local ? 'Saved in this browser' : 'Session saved'); onClose() } catch (err) { toast.error(message(err)); setBusy(false) }
  }
  return (
    <div className='absolute inset-0 z-50 grid place-items-center bg-slate-950/50 p-4' onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <form onSubmit={submit} role='dialog' aria-modal='true' aria-label='Save session' className='w-full max-w-sm rounded-xl bg-white p-5 shadow-xl'>
        <h2 className='text-base font-semibold text-slate-900'>Save this session</h2>
        <label className='mt-3 block text-xs text-slate-600'>Name<input autoFocus required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className='mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-primary focus:outline-none' /></label>
        <p className='mt-2 text-xs text-slate-500'>Saving under a name you already used replaces that session.</p>
        <div className='mt-4 flex justify-end gap-2'><Button tone='plain' onClick={onClose}>Cancel</Button><button type='submit' disabled={busy || !name.trim()} className='rounded-md bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50'>{busy ? 'Saving…' : 'Save'}</button></div>
      </form>
    </div>
  )
}
