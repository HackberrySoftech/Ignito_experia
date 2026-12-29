/** Validates and stores Biology Lab sessions. The simulations run in the browser; nothing here uses containers or tokens. */
import { badRequest, notFound } from "../../lib/errors.js";
import { findModule } from "../data/modules.js";
import * as repo from "../repositories/sessionRepository.js";
import { experimentRow } from "../repositories/catalogueRepository.js";
import { stored } from "./guard.js";

export const MAX_SAVED = 50;
export const MAX_STATE_BYTES = 200_000;

/** `published` is the id of an experiment that was found in the database; the built-in activities are always known. */
export function normalizeSession(body, published = null) {
  const mod = findModule(String(body?.moduleId || "")) || (published && { id: published });
  if (!mod) throw badRequest("Unknown biology experiment.");
  const name = String(body?.name || "").trim();
  if (!name || name.length > 120) throw badRequest("Give the session a name of up to 120 characters.");
  const state = body?.state;
  if (!state || typeof state !== "object" || Array.isArray(state)) throw badRequest("The session state is missing.");
  if (Buffer.byteLength(JSON.stringify(state)) > MAX_STATE_BYTES) throw badRequest("The session is too large to save.");
  return { moduleId: mod.id, name, state };
}

export const listSessions = (userId) => stored(() => repo.list(userId));
export const getSession = (userId, id) => stored(async () => {
  const session = await repo.get(userId, id);
  if (!session) throw notFound("Saved session not found");
  return session;
});
export const saveSession = ({ userId, tenantId }, body) => {
  const id = String(body?.moduleId || "");
  return stored(async () => {
    const published = !findModule(id) && /^[a-z0-9-]{1,40}$/.test(id) ? (await experimentRow(id))?.slug : null, input = normalizeSession(body, published);
    const existing = await repo.list(userId);
    if (existing.length >= MAX_SAVED && !existing.some((s) => s.name.toLowerCase() === input.name.toLowerCase())) throw badRequest(`You can keep ${MAX_SAVED} saved sessions. Delete one first.`);
    await repo.save({ userId, tenantId, ...input });
    return repo.list(userId);
  });
};
export const deleteSession = (userId, id) => stored(async () => {
  if (!(await repo.remove(userId, id))) throw notFound("Saved session not found");
});
