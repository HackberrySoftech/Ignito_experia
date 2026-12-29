import './styles/index.css'
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas } from '@react-three/fiber'
import { Toaster } from 'sonner'
import BiologyLab from './features/biology'
import { OrganismModel } from './features/biology/organisms/Organism'
import { Lights } from './features/biology/scene/Stage'
import { useBio } from './features/biology/store'
import { fetchContent, type OrganismCard } from './features/biology/content'
const q = new URLSearchParams(location.search), t = q.get('token')
if (t) localStorage.setItem('auth-access-token', t)
;(window as any).bio = useBio
function Grid() {
  const [list, set] = useState<OrganismCard[]>([]), n = Number(q.get('n') ?? 24), p = Number(q.get('page') ?? 0), cols = Number(q.get('cols') ?? 6), view = (q.get('view') ?? 'normal') as any
  useEffect(() => { fetchContent<any>('/organisms?limit=200').then((r) => set(q.get('only') ? q.get('only')!.split(',').map((s) => r.items.find((o: any) => o.slug === s)) : r.items.slice(p * n, p * n + n))) }, [])
  useEffect(() => { useBio.getState().set({ section: { on: view === 'section', axis: 'z', pos: 0 } }) }, [])
  const rows = Math.ceil(n / cols), gap = 2.7
  return <div style={{ width: 1500, height: 1000, position: 'relative', background: '#eef3f6' }}>
    <Canvas orthographic camera={{ zoom: 1500 / (cols * gap), position: [0, 0, 20] }} onCreated={({ gl }) => { gl.localClippingEnabled = true }}><Lights />{list.map((o, i) => <OrganismModel key={o.slug} organism={o} view={view} selected={null} offset={[((i % cols) - (cols - 1) / 2) * gap, ((rows - 1) / 2 - Math.floor(i / cols)) * gap * (4 / 4) * (1000 / 1500) * cols / rows, 0]} />)}</Canvas>
    <div style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: `repeat(${cols},1fr)`, gridTemplateRows: `repeat(${rows},1fr)`, fontSize: 11, pointerEvents: 'none' }}>{list.map((o) => <div key={o.slug}>{o.slug}</div>)}</div>
  </div>
}
function App() {
  const read = () => { const [view, id, disease] = decodeURIComponent(location.hash.slice(1)).split('/'); return { view: (view || 'home') as any, id: id || undefined, disease: disease || undefined } }
  const [at, set] = useState(read)
  useEffect(() => { const f = () => set(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const go = useCallback((v: string, i?: string, d?: string) => { location.hash = [v, i ?? '', d ?? ''].join('/') }, [])
  return <div style={{ height: '100vh' }}><BiologyLab lab={q.get('lab') === 'micro' ? 'micro' : 'human'} {...at} onGo={go} onExit={() => undefined} /><Toaster /></div>
}
createRoot(document.getElementById('root')!).render(q.get('grid') ? <Grid /> : <App />)
// refresh
