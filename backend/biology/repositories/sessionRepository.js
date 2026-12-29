/** Saved Biology Lab sessions. Every query is limited to the signed-in student's own rows. */
import pool from "../../lib/mysql.js";

const q = async (sql, params) => (await pool.query(sql, params))[0];
const FIELDS = "Id AS id, ModuleId AS moduleId, Name AS name, CreatedAt AS createdAt, UpdatedAt AS updatedAt";

export const list = (userId) => q(`SELECT ${FIELDS} FROM biology_saved_sessions WHERE UserId = ? ORDER BY UpdatedAt DESC`, [userId]);
export const get = async (userId, id) => {
  const [r] = await q(`SELECT ${FIELDS}, State AS state FROM biology_saved_sessions WHERE UserId = ? AND Id = ?`, [userId, id]);
  return r ? { ...r, state: typeof r.state === "string" ? JSON.parse(r.state) : r.state } : null;
};
/** A session saved again under the same name replaces the earlier one. */
export const save = ({ userId, tenantId, moduleId, name, state }) =>
  q("INSERT INTO biology_saved_sessions (TenantId, UserId, ModuleId, Name, State) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE ModuleId = VALUES(ModuleId), State = VALUES(State), UpdatedAt = CURRENT_TIMESTAMP", [tenantId, userId, moduleId, name, JSON.stringify(state)]);
export const remove = async (userId, id) => (await q("DELETE FROM biology_saved_sessions WHERE UserId = ? AND Id = ?", [userId, id])).affectedRows === 1;
