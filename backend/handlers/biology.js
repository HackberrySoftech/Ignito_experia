/** /api/biology/* — content, student records and owner administration of the browser-based Biology & Microbiology Lab. */
import crypto from "crypto";
import { ok } from "../lib/apigw.js";
import { badRequest, forbidden, notFound, unauthorized } from "../lib/errors.js";
import { ENV } from "../config/env.js";
import { ROLES } from "../constants/roles.js";
import { requireRoles } from "../middleware/PermissionMiddleware.js";
import { resolveAuthTenantId } from "../lib/studentTenant.js";
import * as catalogue from "../biology/repositories/catalogueRepository.js";
import * as admin from "../biology/services/adminService.js";
import { stored } from "../biology/services/guard.js";
import { discard, uploadModel } from "../biology/services/modelUpload.js";
import * as sessions from "../biology/services/sessionService.js";
import * as student from "../biology/services/studentService.js";

// ---- Content: any signed-in user ----
/** Only plain text values reach a query. Express can turn "?a[b]=1" into an object, which the SQL driver would expand. */
const texts = (q) => Object.fromEntries(Object.entries(q || {}).filter(([, v]) => typeof v === "string"));
const read = (fn) => async (p) => ok(await stored(() => fn(texts(p.queryStringParameters), p.pathParameters || {})));
const found = async (work, what) => { const v = await work; if (!v) throw notFound(`${what} not found`); return v; };
const structures = async (table, find, id, what) => { const row = await found(find(id), what); return { structures: await table(row.id) }; };
const CONTENT = [
  ["/categories", async () => ({ categories: await catalogue.categories() })],
  ["/categories/:slug", async (_q, { slug }) => {
    const all = await catalogue.categories(), category = await found(Promise.resolve(all.find((c) => c.slug === slug)), "Category");
    const [organisms, experiments, topics] = await Promise.all([catalogue.organisms({ category: slug, limit: 200 }), catalogue.experiments({ category: slug, limit: 200 }), catalogue.topics({ category: slug, limit: 200 })]);
    return { category, children: all.filter((c) => c.parent === slug), organisms: organisms.items, experiments: experiments.items, topics: topics.items };
  }],
  ["/levels", async () => ({ levels: await catalogue.levels() })],
  ["/topics", (q) => catalogue.topics(q)],
  ["/topics/:slug", async (_q, { slug }) => ({ topic: await found(catalogue.topic(slug), "Topic") })],
  ["/organisms", (q) => catalogue.organisms(q)],
  ["/organisms/:slug", async (_q, { slug }) => ({ organism: await found(catalogue.organism(slug), "Organism") })],
  ["/organisms/:id/structures", (_q, { id }) => structures(catalogue.organismStructures, catalogue.organism, id, "Organism")],
  ["/systems", async () => ({ systems: await catalogue.systems() })],
  ["/systems/:slug", async (_q, { slug }) => ({ system: await found(catalogue.system(slug), "Body system") })],
  ["/organs", (q) => catalogue.organs(q)],
  ["/organs/:slug", async (_q, { slug }) => ({ organ: await found(catalogue.organ(slug), "Organ") })],
  ["/organs/:id/structures", (_q, { id }) => structures(catalogue.organStructures, catalogue.organ, id, "Organ")],
  ["/diseases", (q) => catalogue.diseases(q)],
  ["/diseases/:slug", async (_q, { slug }) => ({ disease: await found(catalogue.disease(slug), "Disease") })],
  ["/models", (q) => catalogue.models(q)],
  ["/models/:id", async (_q, { id }) => ({ model: await found(catalogue.model(id), "3D model") })],
  ["/experiments", (q) => catalogue.experiments(q)],
  ["/experiments/:slug", async (_q, { slug }) => ({ experiment: await found(catalogue.experiment(slug), "Experiment") })],
  ["/experiments/:id/steps", async (_q, { id }) => ({ steps: await catalogue.experimentSteps((await found(catalogue.experimentRow(id), "Experiment")).id) })],
  ["/microscopes", async () => ({ microscopes: await catalogue.microscopes() })],
  ["/specimens", (q) => catalogue.specimens(q)],
  ["/specimens/:id", async (_q, { id }) => ({ specimen: await found(catalogue.specimen(id), "Specimen") })],
  ["/staining-methods", async () => ({ methods: await catalogue.stainingMethods() })],
  ["/staining-methods/:id", async (_q, { id }) => ({ method: await found(catalogue.stainingMethod(id), "Staining method") })],
  ["/instruments", (q) => catalogue.instruments(q)],
  ["/instruments/:slug", async (_q, { slug }) => ({ instrument: await found(catalogue.instrument(slug), "Instrument") })],
  ["/search", async (q) => { const t = String(q.q || "").trim(); if (t.length < 2) throw badRequest("Enter at least two characters."); return catalogue.search(t); }],
];

// ---- Student records: the student is always the signed-in one ----
const asStudent = (fn) => async (p) => {
  requireRoles(ROLES.STUDENT)(p);
  const userId = Number(p.auth?.userId);
  if (!Number.isInteger(userId) || userId <= 0) throw unauthorized("Student account required");
  const tenantId = await resolveAuthTenantId(p.auth, { fallback: "PLATFORM" });
  return ok(await fn({ userId, tenantId }, p.body || {}, p.pathParameters || {}, p));
};
const sessionId = ({ id }) => {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw badRequest("Invalid session id");
  return n;
};
/** "/sessions" is the first address of the saved cases; "/saved" is the same service. */
const saved = (path) => [
  ["GET", path, async (c) => ({ sessions: await sessions.listSessions(c.userId) })],
  ["POST", path, async (c, b) => ({ sessions: await sessions.saveSession(c, b) })],
  ["GET", `${path}/:id`, async (c, _b, params) => ({ session: await sessions.getSession(c.userId, sessionId(params)) })],
  ["DELETE", `${path}/:id`, async (c, _b, params) => { await sessions.deleteSession(c.userId, sessionId(params)); return {}; }],
];
const STUDENT = [
  ...saved("/sessions"), ...saved("/saved"),
  ["POST", "/session/start", async (c, b) => ({ session: await student.startSession(c, b) })],
  ["POST", "/session/action", async (c, b) => ({ session: await student.act(c, b) })],
  ["POST", "/session/reset", async (c, b) => ({ session: await student.resetSession(c, b) })],
  ["POST", "/reaction/apply", async (c, b) => ({ reaction: await student.applyReaction(c, b) })],
  ["GET", "/observations", async (c) => ({ observations: await student.allObservations(c) })],
  ["POST", "/observations", async (c, b) => ({ observation: await student.observe(c, b) })],
  ["GET", "/observations/:sessionId", async (c, _b, p) => ({ observations: await student.observationsOf(c, p.sessionId) })],
  ["DELETE", "/observations/:id", async (c, _b, p) => { await student.removeObservation(c, p.id); return {}; }],
  ["GET", "/progress", async (c) => ({ progress: await student.progress(c) })],
  ["POST", "/progress/start", async (c, b) => ({ progress: await student.startProgress(c, b) })],
  ["PUT", "/progress", async (c, b) => ({ progress: await student.updateProgress(c, b) })],
  ["GET", "/favourites", async (c) => ({ favourites: await student.favourites(c) })],
  ["POST", "/favourites", async (c, b) => ({ favourites: await student.addFavourite(c, b) })],
  ["DELETE", "/favourites/:type/:slug", async (c, _b, p) => ({ favourites: await student.removeFavourite(c, p) })],
];

// ---- Owner administration: reached only through the owner backend, which checks the owner's sign-in ----
function requireOwnerService(p) {
  if (process.env.NODE_ENV === "production" && !process.env.INTERNAL_SERVICE_TOKEN) throw forbidden("Set INTERNAL_SERVICE_TOKEN to enable biology laboratory administration.");
  const given = Buffer.from(String(p.headers?.["x-internal-service-token"] || "")), expected = Buffer.from(ENV.internalServiceToken), owner = String(p.headers?.["x-owner-id"] || "").slice(0, 57);
  if (!owner || given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw unauthorized("Owner access required");
  return `owner:${owner}`;
}
const asOwner = (fn) => async (p) => {
  let owner;
  // The upload middleware has already written the file, so a refused request must remove it again.
  try { owner = requireOwnerService(p); } catch (e) { await discard(p.files); throw e; }
  return ok(await fn(owner, p.pathParameters || {}, p.body || {}, texts(p.queryStringParameters), p));
};
const ADMIN = [
  ["GET", "/admin/meta", async () => admin.meta()],
  ["POST", "/admin/model-file", async (owner, _p, body, _q, p) => uploadModel(p.files, body, owner)],
  ["GET", "/admin/options/:resource", async (_o, p, _b, q) => ({ options: await admin.options(p.resource, q.q) })],
  ["GET", "/admin/:resource", async (_o, p, _b, q) => admin.list(p.resource, q)],
  ["POST", "/admin/:resource", async (owner, p, body) => ({ item: await admin.create(p.resource, body, owner) })],
  ["GET", "/admin/:resource/:id", async (_o, p) => ({ item: await admin.get(p.resource, p.id) })],
  ["PUT", "/admin/:resource/:id", async (owner, p, body) => ({ item: await admin.update(p.resource, p.id, body, owner) })],
  ["DELETE", "/admin/:resource/:id", async (owner, p) => ({ removed: await admin.remove(p.resource, p.id, owner) })],
];

export const BIOLOGY_ROUTES = [
  ...ADMIN.map(([method, path, fn]) => ({ method, path: `/biology${path}`, auth: false, handler: asOwner(fn) })),
  ...CONTENT.map(([path, fn]) => ({ method: "GET", path: `/biology${path}`, auth: true, handler: read(fn) })),
  ...STUDENT.map(([method, path, fn]) => ({ method, path: `/biology${path}`, auth: true, handler: asStudent(fn) })),
];
