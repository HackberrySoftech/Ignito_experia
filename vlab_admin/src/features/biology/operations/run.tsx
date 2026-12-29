/** Shared behaviour of the guided operations: applying tools, step progress, and checklist. */
import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Check, Circle, CircleDot } from 'lucide-react'
import { findTool, INSTRUMENTS } from '@biology/data/instruments.js'
import { PROCEDURES } from '@biology/data/operations.js'
import * as proc from '@biology/engines/procedure.js'
import { Button, Note, Section, Stat } from '../components/ui'
import type { LabModule } from '../experiments/run'
import { ToolField, type Target } from '../scene/tools'
import { bio, runtime, useBio } from '../store'
import type { V3 } from '../types'

export interface Step { id: string; title: string; text: string; tool: string; target: string; seconds: number; done: string }
export const stepsOf = (op: string) => (PROCEDURES as Record<string, Step[]>)[op]
export const amount = (op: string, step: string): number => (runtime.sim?.step === undefined ? 0 : proc.stepAmount(runtime.sim, op, step))
export const ease = (x: number) => x * x * (3 - 2 * x)

/** Current state, refreshed about 7 times a second, or at every animation step while one runs. */
export function useOp(op: string) {
  useBio((s) => s.tick)
  const sim = runtime.sim as ReturnType<typeof proc.createProcedure>
  return { sim, a: (id: string) => ease(amount(op, id)), step: stepsOf(op)[sim?.step] as Step | undefined }
}
/** Group moved every frame from step progress. */
export function Move({ f, children }: { f: (g: THREE.Group, t: number) => void; children: ReactNode }) {
  const g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (g.current && runtime.sim?.step !== undefined) f(g.current, clock.elapsedTime) })
  return <group ref={g}>{children}</group>
}
const MOTION: Record<string, 'press' | 'saw' | 'turn' | 'still'> = { scalpel: 'saw', scissors: 'press', drill: 'turn', antiseptic: 'saw', suction: 'saw', syringe: 'still', contrast: 'still', guidewire: 'still', 'balloon-stent': 'still', tourniquet: 'still', stethoscope: 'still', endoscope: 'still', 'ecg-monitor': 'still', dressing: 'still', 'test-tube': 'still' }

export function OpField({ op, targets, tilt, fill, scale, hideTool }: { op: string; targets: Target[]; tilt?: V3; fill?: (step: Step, p: number) => number | undefined; scale?: number; hideTool?: string[] }) {
  const { sim, step } = useOp(op), wait = useRef(0)
  useFrame((_, dt) => {
    const s = bio(), q = runtime.sim
    if (q?.step === undefined || !s.run) return
    if (s.playing) {
      const done = proc.stepProcedure(q, op, Math.min(dt, 0.05) * s.speed) as Step | null
      if (done) { (q.events ??= {})[done.id] = true; s.addLog(done.done, 'good'); s.set({ tool: null }) }
    }
    wait.current += dt
    if (wait.current > (q.running ? 0.03 : 0.2)) { wait.current = 0; s.set({ tick: s.tick + 1 }) }
  })
  const at = targets.find((t) => t.name === step?.target)
  return <ToolField targets={targets} enabled={!sim.running && !sim.finished} scale={scale}
    onUse={(tool, target) => { const r = proc.applyTool(runtime.sim, op, tool, target); bio().addLog(r.message, r.ok ? 'info' : 'warn') }}
    working={sim.running && step && at && !hideTool?.includes(step.id) ? { tool: step.tool, at: at.at, tilt, motion: MOTION[step.tool] ?? 'press', fill: fill?.(step, sim.progress) } : null} />
}

/** Builds the panels of one operation round its scene. */
export function operation(op: string, extraTools: string[], about: LabModule['about'], scene: LabModule['Scene'], more: Partial<LabModule> & { Readings?: LabModule['Observe'] } = {}): LabModule {
  const steps = stepsOf(op), order = [...INSTRUMENTS.map((i) => i.id), 'antiseptic', 'contrast', 'guidewire', 'balloon-stent', 'tourniquet', 'dressing']
  const tools = [...new Set([...steps.map((s) => s.tool), ...extraTools])].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((id) => ({ id, name: findTool(id)!.name }))
  const { Readings, ...rest } = more
  function Controls() {
    const { sim, step } = useOp(op)
    if (sim?.step === undefined) return null
    return (
      <>
        {step ? (
          <div className='space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3'>
            <p className='text-xs text-slate-600'>Step {sim.step + 1} of {steps.length}</p><p className='text-sm font-semibold text-slate-900'>{step.title}</p><p className='text-sm text-slate-700'>{step.text}</p>
            {sim.running ? <div role='progressbar' aria-valuenow={Math.round(sim.progress * 100)} className='h-1.5 overflow-hidden rounded bg-red-100'><div className='h-full bg-primary' style={{ width: `${sim.progress * 100}%` }} /></div>
              : <Button tone='plain' onClick={() => { bio().set({ tool: step.tool }); bio().addLog(`Hint: use the ${findTool(step.tool)!.name} on “${step.target}”.`) }}>Pick up the right instrument for me</Button>}
          </div>
        ) : <Note><strong>Procedure complete.</strong> All {steps.length} steps are done. Reset to practise again.</Note>}
        <Section title='Steps'><ol className='space-y-1'>{steps.map((s, i) => { const done = i < sim.step, now = i === sim.step; return <li key={s.id} aria-current={now ? 'step' : undefined} className={`flex gap-2 text-xs ${done ? 'text-slate-500' : now ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{done ? <Check className='h-4 w-4 shrink-0 text-emerald-600' /> : now ? <CircleDot className='h-4 w-4 shrink-0 text-primary' /> : <Circle className='h-4 w-4 shrink-0 text-slate-300' />}<span>{s.title}{done && <span className='block font-normal'>{s.done}</span>}</span></li> })}</ol></Section>
      </>
    )
  }
  function Observe() {
    const { sim } = useOp(op)
    if (sim?.step === undefined) return null
    return <><div className='grid grid-cols-2 gap-2'><Stat label='Steps done' value={`${sim.step}/${steps.length}`} /><Stat label='Time' value={`${Math.floor(sim.time / 60)}:${String(Math.floor(sim.time % 60)).padStart(2, '0')}`} /></div>{Readings && <Readings />}</>
  }
  return { engine: { defaults: {}, create: proc.createProcedure, step: () => undefined }, Scene: scene, Controls, Observe, tools, about, guided: true, ...rest }
}
