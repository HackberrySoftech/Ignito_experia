import { HttpError } from "../../lib/errors.js";

/** The tables are created by scripts/create_biology_tables.mjs, never at startup, so they may not exist yet. */
export async function stored(work) {
  try {
    return await work();
  } catch (e) {
    if (e?.code === "ER_NO_SUCH_TABLE") throw new HttpError("The biology laboratory storage is not set up on this server yet.", 503, { code: "BIOLOGY_STORAGE_NOT_READY" });
    throw e;
  }
}
