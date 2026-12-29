/** Step progress of any experiment. A step with `interaction_config.event` completes itself; the others are ticked off. */
export const stepDone = (s, events = {}, ticked = []) => { const e = s.event ?? s.interactionConfig?.event; return e ? Boolean(events[e]) : ticked.includes(s.number ?? s.stepNumber); };
export function progressOf(steps, events, ticked) {
  const done = steps.map((s) => stepDone(s, events, ticked)), n = done.filter(Boolean).length, current = done.indexOf(false);
  return { done, count: n, current: current < 0 ? steps.length : current, percent: steps.length ? Math.round((100 * n) / steps.length) : 0, complete: steps.length > 0 && n === steps.length };
}
