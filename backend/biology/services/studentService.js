/** Rules for laboratory sessions, observations, progress and favourites. The student always comes from the sign-in, never from the body. */
import { badRequest, notFound } from "../../lib/errors.js";
import * as gastric from "../engines/gastric.js";
import * as catalogue from "../repositories/catalogueRepository.js";
import * as repo from "../repositories/studentRepository.js";
import { stored } from "./guard.js";

export const MAX_STATE_BYTES = 200_000, MAX_LOGS = 2000;
const plain = (v, what, max = MAX_STATE_BYTES) => {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v)) throw badRequest(`${what} must be an object.`);
  if (Buffer.byteLength(JSON.stringify(v)) > max) throw badRequest(`${what} is too large.`);
  return v;
};
const text = (v, max) => (v === undefined || v === null || v === "" ? null : String(v).trim().slice(0, max) || null);
const id = (v, what) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0) throw badRequest(`Invalid ${what}.`); return n; };
async function experimentOf(key) {
  if (!key) throw badRequest("Choose an experiment.");
  const e = await catalogue.experimentRow(key);
  if (!e) throw notFound("Experiment not found");
  return e;
}
async function ownSession(c, value) {
  const s = await repo.session(c, id(value, "session id"));
  if (!s) throw notFound("Laboratory session not found");
  return s;
}

export const startSession = (c, b) => stored(async () => {
  const e = await experimentOf(b.experiment ?? b.experimentId), sessionId = await repo.createSession(c, { experimentId: e.id, type: ["operation", "examination"].includes(e.simulationType) ? "procedure" : "experiment", state: plain(b.state, "The state") });
  return repo.session(c, sessionId);
});
export const act = (c, b) => stored(async () => {
  const s = await ownSession(c, b.sessionId), action = text(b.action, 60);
  if (!action || !/^[a-z0-9_-]+$/i.test(action)) throw badRequest("Name the action with letters, digits or dashes.");
  if (s.status !== "active") throw badRequest("This session is finished. Reset it or start a new one.");
  if ((await repo.countLogs(s.id)) >= MAX_LOGS) throw badRequest("This session has reached its limit of recorded actions.");
  await repo.log(s.id, { action, instrument: await repo.instrumentId(b.instrument), target: text(b.target, 160), data: plain(b.data, "The action data", 10_000) });
  if (b.state !== undefined || action === "complete") await repo.updateSession(c, s.id, { state: b.state === undefined ? undefined : plain(b.state, "The state"), status: action === "complete" ? "completed" : "active" });
  return repo.session(c, s.id);
});
export const resetSession = (c, b) => stored(async () => {
  const s = await ownSession(c, b.sessionId);
  await repo.updateSession(c, s.id, { state: null, status: "active" });
  if ((await repo.countLogs(s.id)) < MAX_LOGS) await repo.log(s.id, { action: "reset", instrument: null, target: null, data: null });
  return repo.session(c, s.id);
});

/** Runs the stomach model on the server. The starting state is the one stored for this session, not one sent by the client. */
export const applyReaction = (c, b) => stored(async () => {
  const material = String(b.material || ""), secretion = b.secretion ?? "normal", seconds = Math.min(120, Math.max(1, Number(b.seconds) || 10));
  if (!Object.hasOwn(gastric.MATERIALS, material)) throw badRequest(`Unknown substance. Use one of: ${Object.keys(gastric.MATERIALS).join(", ")}.`);
  if (!["off", "normal", "high"].includes(secretion)) throw badRequest("Secretion must be off, normal or high.");
  const s = b.sessionId ? await ownSession(c, b.sessionId) : null;
  if (s && s.status !== "active") throw badRequest("This session is finished. Reset it or start a new one.");
  const sim = { ...gastric.create(), ...(s?.currentState?.gastric || {}) }, before = sim.ph, problem = gastric.add(sim, material);
  if (problem) throw badRequest(problem);
  for (let t = 0; t < seconds * 20; t++) gastric.step(sim, { secretion }, 0.05);
  sim.history = (sim.history || []).slice(-120);
  if (s) { await repo.updateSession(c, s.id, { state: { ...(s.currentState || {}), gastric: sim }, status: "active" }); await repo.log(s.id, { action: "reaction", instrument: null, target: material, data: { before, after: sim.ph, seconds } }); }
  return { material, equation: gastric.EQUATIONS[material], note: gastric.MATERIALS[material].note, before, ph: sim.ph, volumeMl: Math.round(sim.volume * 1000), co2Ml: Math.round(sim.co2), irritation: sim.irritation, history: sim.history, disclaimer: "Educational simulation, not a treatment recommendation." };
});

export const observe = (c, b) => stored(async () => {
  const s = b.sessionId ? await ownSession(c, b.sessionId) : null, e = b.experiment ? await experimentOf(b.experiment) : null, sp = b.specimen ? await catalogue.specimen(b.specimen) : null;
  if (b.specimen && !sp) throw notFound("Specimen not found");
  const o = { sessionId: s?.id ?? null, experimentId: s?.experimentId ?? e?.id ?? null, specimenId: sp?.id ?? null, data: plain(b.data, "The observation data", 20_000), notes: text(b.notes, 4000) };
  if (!o.data && !o.notes) throw badRequest("Write a note or record a value.");
  return { id: await repo.addObservation(c, o) };
});
export const observationsOf = (c, sessionId) => stored(async () => repo.observations(c, { sessionId: (await ownSession(c, sessionId)).id }));
export const allObservations = (c) => stored(() => repo.observations(c));
export const removeObservation = (c, value) => stored(async () => { if (!(await repo.deleteObservation(c, id(value, "observation id")))) throw notFound("Observation not found"); });

export const startProgress = (c, b) => stored(async () => { await repo.saveProgress(c, (await experimentOf(b.experiment)).id, 0, 0); return repo.progress(c); });
export const updateProgress = (c, b) => stored(async () => {
  const e = await experimentOf(b.experiment), steps = await catalogue.experimentSteps(e.id), step = Number(b.step), done = Number(b.completedSteps ?? b.step);
  if (![step, done].every((n) => Number.isInteger(n) && n >= 0 && n <= steps.length)) throw badRequest("The step number does not belong to this experiment.");
  await repo.saveProgress(c, e.id, step, steps.length ? Math.round((100 * done) / steps.length) : 0);
  return repo.progress(c);
});
export const progress = (c) => stored(() => repo.progress(c));

/** Checks the entry and returns its id. */
const entity = (b) => stored(async () => {
  if (typeof b.type !== "string" || !Object.hasOwn(repo.FAVOURITE, b.type)) throw badRequest("This kind of entry cannot be saved.");
  const found = await repo.entityId(b.type, b.slug);
  if (!found) throw notFound("Entry not found");
  return found;
});
export const favourites = (c) => stored(() => repo.favourites(c));
export const addFavourite = async (c, b) => { await repo.addFavourite(c, b.type, await entity(b)); return favourites(c); };
export const removeFavourite = async (c, b) => { await repo.removeFavourite(c, b.type, await entity(b)); return favourites(c); };
