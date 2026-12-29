/** Runs a guided procedure: one tool on one target per step. State is plain JSON so it can be saved. */
import { PROCEDURES } from "../data/operations.js";
import { findTool } from "../data/instruments.js";

export const createProcedure = () => ({ step: 0, progress: 0, running: false, finished: false, correct: 0, mistakes: 0, time: 0 });

/** Tries a tool on a target. Returns { ok, message }. */
export function applyTool(sim, opId, toolId, target) {
  const step = PROCEDURES[opId]?.[sim.step];
  if (sim.finished || !step) return { ok: false, message: "The procedure is complete. Reset it to practise again." };
  if (sim.running) return { ok: false, message: "Wait for the current step to finish." };
  const tool = findTool(toolId)?.name || toolId;
  if (toolId !== step.tool) {
    sim.mistakes += 1;
    return { ok: false, message: `${tool} is not the right instrument for “${step.title}”. ${step.text}` };
  }
  if (target !== step.target) {
    sim.mistakes += 1;
    return { ok: false, message: `Right instrument, wrong place. Use the ${tool} on: ${step.target}.` };
  }
  sim.running = true;
  sim.progress = 0;
  return { ok: true, message: `${step.title}: ${tool} on ${step.target}.` };
}

/** Advances the running step. Returns the finished step, or null. */
export function stepProcedure(sim, opId, dt) {
  sim.time += dt;
  if (!sim.running) return null;
  const steps = PROCEDURES[opId];
  const step = steps[sim.step];
  sim.progress = Math.min(1, sim.progress + dt / step.seconds);
  if (sim.progress < 1) return null;
  sim.running = false;
  sim.progress = 0;
  sim.correct += 1;
  sim.step += 1;
  sim.finished = sim.step >= steps.length;
  return step;
}

/** 0..1 completion of a named step: 1 once passed, its live progress while running, otherwise 0. */
export function stepAmount(sim, opId, stepId) {
  const i = PROCEDURES[opId].findIndex((s) => s.id === stepId);
  return sim.step > i ? 1 : sim.step === i && sim.running ? sim.progress : 0;
}
export const accuracy = (sim) => (sim.correct + sim.mistakes ? sim.correct / (sim.correct + sim.mistakes) : 1);
