/**
 * Creates the Biology & Microbiology Lab tables in the configured MySQL database and fills in the built-in content.
 * Additive and safe to run again: only biology_* tables are written, and rows edited by an owner are kept.
 *   node scripts/create_biology_tables.mjs [--schema-only]
 */
import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });
const { default: pool } = await import("../lib/mysql.js");
const { installBiology } = await import("../lib/biologySchema.js");
try {
  const stats = await installBiology(pool, { schemaOnly: process.argv.includes("--schema-only") });
  console.log("[biology] tables are ready. New or updated rows:", stats);
} catch (e) {
  console.error("[biology] setup failed:", e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
