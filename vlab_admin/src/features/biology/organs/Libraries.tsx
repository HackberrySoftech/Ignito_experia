/** Card pages: organs, diseases and instruments. Every picture is a render of the model itself. */
import { useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, Search } from 'lucide-react'
import { Thumb } from '../components/Thumb'
import { DISEASE_GROUPS, DISEASES } from '../diseases/catalogue'
import { LAB_INFO, useInstruments, useLab } from '../lab'
import { useBio } from '../store'
import { findOrgan, missingAssets, MODELS, ORGANS, SOURCE_LABEL, SYSTEMS } from './catalogue'

export function Page({ title, intro, search, crumbs, actions, children }: { title: string; intro: string; crumbs?: [string, () => void][]; actions?: ReactNode; search?: { value: string; set: (v: string) => void; label: string }; children: ReactNode }) {
  const lab = useLab()
  return (
    <div className='h-full overflow-y-auto bg-slate-50 px-5 py-5 lg:px-8'>
      <div>
        <nav aria-label='Breadcrumb' className='mb-2 flex items-center gap-1 text-xs text-slate-500'><button type='button' onClick={() => useBio.getState().go('home')} className='hover:text-primary'>{LAB_INFO[lab].name}</button>{crumbs?.map(([name, open]) => <span key={name} className='flex items-center gap-1'><ChevronRight className='h-3 w-3' /><button type='button' onClick={open} className='hover:text-primary'>{name}</button></span>)}<ChevronRight className='h-3 w-3' /><span className='text-slate-700'>{title}</span></nav>
        <header className='flex flex-wrap items-end gap-4'>
          <div className='min-w-56 flex-1'><h1 className='text-xl font-semibold text-slate-900'>{title}</h1><p className='mt-1 max-w-4xl text-sm text-slate-600'>{intro}</p></div>
          {search && <label className='relative'><Search className='absolute top-2.5 left-2.5 h-4 w-4 text-slate-400' /><input value={search.value} onChange={(e) => search.set(e.target.value)} placeholder={search.label} aria-label={search.label} className='w-60 rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-8 text-sm focus:border-primary focus:outline-none' /></label>}
          {actions && <div className='flex items-center gap-2'>{actions}</div>}
        </header>
        <div className='mt-5 space-y-7 pb-10'>{children}</div>
      </div>
    </div>
  )
}
export const CARD = 'group flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition hover:border-primary/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary'
export const VIEW = 'bg-[radial-gradient(circle_at_50%_35%,#ffffff,#eceff3)]'

export function OrganLibrary() {
  const go = useBio((s) => s.go), [q, setQ] = useState(''), t = q.trim().toLowerCase()
  const list = ORGANS.filter((o) => !t || `${o.name} ${o.summary}`.toLowerCase().includes(t)), missing = useMemo(missingAssets, [])
  return (
    <Page title='Organ Library' intro='Open any organ to rotate it, name its structures, cut a section or see how disease changes it.' search={{ value: q, set: setQ, label: 'Search organs' }}>
      {SYSTEMS.map((s) => {
        const items = list.filter((o) => o.system === s.id)
        return items.length > 0 && (
          <section key={s.id}>
            <h2 className='mb-2.5 flex items-center gap-2 text-sm font-semibold text-slate-900'><span className='h-2.5 w-2.5 rounded-full' style={{ background: s.color }} />{s.name}</h2>
            <ul className='grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 min-[1800px]:grid-cols-8'>
              {items.map((o) => (
                <li key={o.id}><button type='button' className={CARD} onClick={() => go('organs', o.id)}>
                  {o.source.type === 'missing' ? <div className='grid aspect-[4/3] w-full place-items-center bg-slate-100 px-4 text-center text-xs text-slate-500'>3D model not supplied yet</div> : <Thumb k={`organ:${o.id}`} alt={`3D model: ${o.name}`} className={`aspect-[4/3] w-full ${VIEW}`} />}
                  <div className='p-3'><p className='text-sm font-semibold text-slate-900'>{o.name}</p><p className='mt-0.5 line-clamp-2 text-xs text-slate-500'>{o.summary}</p></div>
                </button></li>
              ))}
            </ul>
          </section>
        )
      })}
      {list.length === 0 && <p className='py-10 text-center text-sm text-slate-500'>No organ matches “{q}”.</p>}
      <details className='rounded-xl border border-slate-200 bg-white p-4 text-sm'>
        <summary className='cursor-pointer font-semibold text-slate-900'>3D model inventory: {MODELS.length} files supplied, {missing.length} items without a file</summary>
        <div className='mt-3 grid gap-6 lg:grid-cols-[3fr_2fr]'>
          <div className='overflow-x-auto'><table className='w-full text-left text-xs'><thead className='text-slate-500'><tr><th className='py-1 pr-3 font-medium'>File</th><th className='pr-3 font-medium'>Parts</th><th className='pr-3 text-right font-medium'>Triangles</th><th className='pr-3 text-right font-medium'>Textures</th><th className='text-right font-medium'>Size</th></tr></thead>
            <tbody className='text-slate-700'>{MODELS.map((m) => <tr key={m.path} className='border-t border-slate-100'><td className='py-1 pr-3 font-medium'>{m.file ?? m.path}</td><td className='pr-3'>{m.meshes.length}</td><td className='pr-3 text-right tabular-nums'>{m.triangles.toLocaleString()}</td><td className='pr-3 text-right tabular-nums'>{m.textures}</td><td className='text-right tabular-nums'>{m.sizeKB.toLocaleString()} KB</td></tr>)}</tbody></table></div>
          <ul className='space-y-1 text-xs text-slate-700'>{missing.map((m) => <li key={m.name} className='flex justify-between gap-3 border-t border-slate-100 py-1'><span className='font-medium'>{m.name}</span><span className='text-right text-slate-500'>{m.handling}</span></li>)}</ul>
        </div>
      </details>
    </Page>
  )
}

export function DiseaseLibrary() {
  const go = useBio((s) => s.go), [q, setQ] = useState(''), t = q.trim().toLowerCase()
  const list = DISEASES.filter((d) => !t || `${d.name} ${d.summary} ${d.symptoms.join(' ')}`.toLowerCase().includes(t))
  return (
    <Page title='Disease Library' intro='Compare healthy and affected organs side by side and move the severity slider to watch the disease progress.' search={{ value: q, set: setQ, label: 'Search diseases or symptoms' }}>
      {DISEASE_GROUPS.map((g) => {
        const items = list.filter((d) => d.system === g.id)
        return items.length > 0 && (
          <section key={g.id}><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>{g.name}</h2>
            <ul className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5'>
              {items.map((d) => <li key={d.id}><button type='button' className={`${CARD} !flex-row`} onClick={() => go('diseases', d.organ, d.id)}><Thumb k={`disease:${d.id}`} alt={`Affected ${findOrgan(d.organ)?.name}`} className={`h-full min-h-28 w-28 shrink-0 ${VIEW}`} /><div className='min-w-0 p-3'><p className='text-sm font-semibold text-slate-900'>{d.name}</p><p className='mt-1 line-clamp-3 text-xs text-slate-600'>{d.summary}</p></div></button></li>)}
            </ul></section>
        )
      })}
      {list.length === 0 && <p className='py-10 text-center text-sm text-slate-500'>No disease matches “{q}”.</p>}
    </Page>
  )
}

export function InstrumentLibrary() {
  const go = useBio((s) => s.go), human = useLab() === 'human', list = useInstruments(), groups = [...new Set(list.map((i) => i.group))]
  return (
    <Page title='Instruments' intro={human ? 'Pick up an instrument to inspect its parts, then try it on a bench specimen.' : 'Pick up an instrument to inspect its parts and learn how to handle it.'}>
      {groups.map((g) => (
        <section key={g}><h2 className='mb-2.5 text-sm font-semibold text-slate-900'>{g}</h2>
          <ul className='grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 min-[1800px]:grid-cols-8'>{list.filter((i) => i.group === g).map((i) => <li key={i.id}><button type='button' className={CARD} onClick={() => go('instruments', i.id)}><Thumb k={`tool:${i.id}`} alt={`3D model: ${i.name}`} className={`aspect-[4/3] w-full ${VIEW}`} /><div className='p-3'><p className='text-sm font-semibold text-slate-900'>{i.name}</p><p className='mt-0.5 line-clamp-2 text-xs text-slate-500'>{i.purpose}</p></div></button></li>)}</ul></section>
      ))}
    </Page>
  )
}
