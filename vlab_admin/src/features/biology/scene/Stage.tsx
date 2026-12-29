/** The laboratory viewport: canvas, medical lighting, camera rig, loading and error states. */
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useBio } from '../store'
import { createLabels, LabelContext, LabelLayer } from './labels'
import type { V3 } from '../types'

export function Lights({ intensity = 1 }: { intensity?: number }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl), room = new RoomEnvironment()
    const rt = pmrem.fromScene(room, 0.04)
    scene.environment = rt.texture
    scene.environmentIntensity = 0.5 * intensity
    return () => { scene.environment = null; rt.dispose(); pmrem.dispose(); room.dispose() }
  }, [gl, scene, intensity])
  return (
    <>
      <directionalLight position={[3, 5, 5]} intensity={1.7 * intensity} color='#fff6ec' />
      <directionalLight position={[-5, 2, 2]} intensity={0.6 * intensity} color='#cfe6ff' />
      <directionalLight position={[0, 3, -6]} intensity={1.1 * intensity} color='#bfe9f2' />
    </>
  )
}

const DIRECTION: Record<string, V3> = { front: [0, 0.06, 1], back: [0, 0.06, -1], left: [1, 0.06, 0], right: [-1, 0.06, 0], top: [0, 1, 0.02] }

function CameraRig({ home, target, min, max, wide }: { home: V3; target: V3; min: number; max: number; wide: number }) {
  const controls = useRef<any>(null)
  const { camera, size } = useThree()
  const cmd = useBio((s) => s.camera)
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null)
  // A narrow viewport needs a more distant camera to keep the whole specimen in view.
  const aspect = size.width / size.height, reach = new THREE.Vector3(...home).distanceTo(new THREE.Vector3(...target)), fit = Math.max(1, 1.25 / aspect, wide / (Math.tan(THREE.MathUtils.degToRad(17)) * aspect * reach))
  const start = useMemo(() => new THREE.Vector3(...home).sub(new THREE.Vector3(...target)).multiplyScalar(fit).add(new THREE.Vector3(...target)), [home.join(), target.join(), fit])
  useEffect(() => { camera.position.copy(start); controls.current?.target.set(...target); controls.current?.update(); goal.current = null }, [start])
  const last = useRef(cmd.n)
  useEffect(() => {
    const c = controls.current
    if (!c || cmd.n === last.current) return
    last.current = cmd.n
    const dist = camera.position.distanceTo(c.target)
    if (cmd.focus) {
      const t = new THREE.Vector3(...cmd.focus)
      const dir = camera.position.clone().sub(c.target).normalize()
      const out = t.clone().setY(t.y * 0.4)
      if (out.lengthSq() > 0.05) dir.lerp(out.normalize(), 0.55).normalize()
      goal.current = { target: t, pos: t.clone().addScaledVector(dir, Math.max(min, start.distanceTo(new THREE.Vector3(...target)) * (cmd.zoom ?? 0.55))) }
    } else if (cmd.zoom) {
      goal.current = { target: c.target.clone(), pos: c.target.clone().add(camera.position.clone().sub(c.target).setLength(THREE.MathUtils.clamp(dist * cmd.zoom, min, max))) }
    } else if (cmd.preset === 'reset') goal.current = { target: new THREE.Vector3(...target), pos: start.clone() }
    else if (cmd.preset) {
      const t = new THREE.Vector3(...target)
      goal.current = { target: t, pos: t.clone().add(new THREE.Vector3(...DIRECTION[cmd.preset]).setLength(start.distanceTo(t))) }
    }
  }, [cmd])
  useFrame((_, dt) => {
    const g = goal.current, c = controls.current
    if (!g || !c) return
    const k = 1 - Math.exp(-dt * 6)
    // Move on an arc round the target, so a front → back change does not pass through the specimen.
    const a = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target)), b = new THREE.Spherical().setFromVector3(g.pos.clone().sub(g.target))
    let d = b.theta - a.theta
    d = Math.atan2(Math.sin(d), Math.cos(d))
    c.target.lerp(g.target, k)
    a.theta += d * k; a.phi += (b.phi - a.phi) * k; a.radius += (b.radius - a.radius) * k
    camera.position.setFromSpherical(a.makeSafe()).add(c.target)
    c.update()
    if (camera.position.distanceTo(g.pos) < 0.01) goal.current = null
  })
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.12} minDistance={min} maxDistance={max} maxPolarAngle={Math.PI * 0.94} onStart={() => { goal.current = null }} />
}

function Loading() {
  const { progress } = useProgress()
  return <div className='pointer-events-none absolute inset-0 grid place-items-center'><div role='status' className='w-48 rounded-lg border border-slate-200 bg-white/95 p-3 text-center text-xs text-slate-700 shadow-sm'>Loading 3D model<div className='mt-2 h-1 overflow-hidden rounded bg-slate-200'><div className='h-full bg-primary transition-all' style={{ width: `${Math.max(6, progress)}%` }} /></div></div></div>
}
function Waiting({ set }: { set: (v: boolean) => void }) {
  useEffect(() => { set(true); return () => set(false) }, [set])
  return null
}

class SceneBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidUpdate(p: { resetKey: string }) { if (p.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className='absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-800'>
        <div className='max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-sm'>
          <p className='font-semibold'>The 3D view could not be shown</p>
          <p className='mt-1 text-xs text-slate-600'>{this.state.error.message}</p>
          <button type='button' className='mt-3 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white' onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      </div>
    )
  }
}

/** Turntable under the specimen. */
export function Pedestal({ y = -1.2, r = 1.5 }: { y?: number; r?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[r, 72]} /><meshStandardMaterial color='#eaf0f3' roughness={0.85} metalness={0.05} envMapIntensity={0.35} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}><ringGeometry args={[r * 0.955, r * 0.975, 96]} /><meshBasicMaterial color='#be2126' transparent opacity={0.5} /></mesh>
      <mesh position={[0, -0.04, 0]}><cylinderGeometry args={[r, r * 1.03, 0.075, 72]} /><meshStandardMaterial color='#c3d0d8' roughness={0.5} metalness={0.2} /></mesh>
    </group>
  )
}

export function Stage({ children, home = [0, 0.35, 5.2], target = [0, 0, 0], min = 0.9, max = 12, wide = 0, id }: { children: ReactNode; home?: V3; target?: V3; min?: number; max?: number; /** Half of the scene width that must stay in view. */ wide?: number; id: string }) {
  const [loading, setLoading] = useState(false), labels = useMemo(createLabels, [id])
  return (
    <SceneBoundary resetKey={id}>
      <Canvas key={id} dpr={[1, 1.75]} camera={{ fov: 34, near: 0.05, far: 60, position: home }} gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.toneMappingExposure = 0.95 }}
        fallback={<p className='p-6 text-sm text-slate-700'>This browser cannot show 3D graphics. Turn on WebGL or hardware acceleration and reload.</p>}>
        <Lights />
        <CameraRig home={home} target={target} min={min} max={Math.max(max, wide * 6)} wide={wide} />
        <LabelContext.Provider value={labels}><Suspense fallback={<Waiting set={setLoading} />}>{children}</Suspense></LabelContext.Provider>
      </Canvas>
      <LabelLayer key={`labels-${id}`} labels={labels} />
      {loading && <Loading />}
    </SceneBoundary>
  )
}
