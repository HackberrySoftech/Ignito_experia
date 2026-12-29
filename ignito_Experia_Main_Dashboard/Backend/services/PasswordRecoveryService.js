/**
 * Owner & Tenant Admin password recovery service (zero email, zero SMS/phone OTP).
 * Supports:
 *   1. One-Time Recovery Codes (IGN-XXXX-XXXX)
 *   2. Authenticator App TOTP (RFC 6238)
 *   3. Admin-Approved Reset Requests (Tenant Admin -> Owner approval -> 15-min RST-XXXX-XXXX)
 */
import bcrypt from "bcryptjs";
import pool from "../config/db.js";
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateApprovalResetCode,
  generateRecoveryCodes,
  generateRequestRef,
  generateTotpSecret,
  verifyHashedCode,
  verifyTotp,
} from "../lib/passwordRecoveryCrypto.js";

const LOCKOUT_MAX_FAILURES = 5;
const LOCKOUT_WINDOW_MINUTES = 15;
const APPROVAL_TTL_MINUTES = 15;
const MIN_PASSWORD_LEN = 8;

const GENERIC_VERIFY_ERROR = "Invalid email or recovery verification code. Please try again.";
const LOCKED_ERROR = "Too many failed recovery attempts. Please wait 15 minutes before trying again.";

function cleanEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function validateNewPassword(newPassword, confirmPassword) {
  if (!newPassword || String(newPassword).length < MIN_PASSWORD_LEN) {
    const err = new Error(`Password must be at least ${MIN_PASSWORD_LEN} characters long.`);
    err.statusCode = 400;
    throw err;
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    const err = new Error("Passwords do not match.");
    err.statusCode = 400;
    throw err;
  }
}

class PasswordRecoveryService {
  async writeAudit({ principalType = null, principalId = null, emailAttempted = null, method, action, success, actorType = null, actorId = null, meta = {} }) {
    try {
      await pool.query(
        `INSERT INTO \`password_recovery_audit\`
         (\`principal_type\`, \`principal_id\`, \`email_attempted\`, \`method\`, \`action\`, \`success\`, \`actor_type\`, \`actor_id\`, \`ip_address\`, \`user_agent\`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          principalType,
          principalId,
          emailAttempted ? cleanEmail(emailAttempted) : null,
          method,
          action,
          success ? 1 : 0,
          actorType,
          actorId,
          String(meta.ip || "").slice(0, 64) || null,
          String(meta.userAgent || "").slice(0, 255) || null,
        ]
      );
    } catch (e) {
      console.warn("[PasswordRecoveryService] Audit log failed:", e.message);
    }
  }

  async assertNotLocked(email) {
    const em = cleanEmail(email);
    const [rows] = await pool.query(
      `SELECT COUNT(*) AS failCount
       FROM \`password_recovery_audit\`
       WHERE \`email_attempted\` = ?
         AND \`success\` = 0
         AND \`action\` = 'RESET_VERIFY'
         AND \`created_at\` >= DATE_SUB(NOW(), INTERVAL ? MINUTE)`,
      [em, LOCKOUT_WINDOW_MINUTES]
    );
    if (Number(rows[0]?.failCount || 0) >= LOCKOUT_MAX_FAILURES) {
      const err = new Error(LOCKED_ERROR);
      err.statusCode = 429;
      throw err;
    }
  }

  async findPrincipalByEmail(email) {
    const em = cleanEmail(email);
    if (!em) return null;

    // 1. Platform Owner
    const [owners] = await pool.query(
      `SELECT \`OwnerId\`, \`Email\`, \`FullName\`, \`PasswordHash\`, \`Status\`
       FROM \`owner_users\`
       WHERE LOWER(\`Email\`) = ? AND \`Status\` = 'active' LIMIT 1`,
      [em]
    );
    if (owners.length > 0) {
      const o = owners[0];
      return {
        principalType: "OWNER",
        principalId: Number(o.OwnerId),
        email: o.Email,
        fullName: o.FullName || "Platform Owner",
        tenantId: null,
        passwordHash: o.PasswordHash || "",
      };
    }

    // 2. University Tenant Admin
    const [tenants] = await pool.query(
      `SELECT \`DbId\`, \`TenantId\`, \`Name\`, \`AdminEmail\`, \`AdminFullName\`, \`AdminPasswordHash\`, \`Status\`
       FROM \`tenants\`
       WHERE LOWER(\`AdminEmail\`) = ? LIMIT 1`,
      [em]
    );
    if (tenants.length > 0 && String(tenants[0].Status || "").toUpperCase() === "ACTIVE") {
      const t = tenants[0];
      return {
        principalType: "TENANT_ADMIN",
        principalId: Number(t.DbId),
        email: t.AdminEmail,
        fullName: t.AdminFullName || t.Name || "Tenant Admin",
        tenantId: t.TenantId,
        passwordHash: t.AdminPasswordHash || "",
      };
    }

    return null;
  }

  async updatePrincipalPassword(conn, principal, newPassword) {
    const hash = await bcrypt.hash(newPassword, 10);
    if (principal.principalType === "OWNER") {
      await conn.query(
        "UPDATE `owner_users` SET `PasswordHash` = ?, `UpdatedDate` = NOW() WHERE `OwnerId` = ?",
        [hash, principal.principalId]
      );
    } else if (principal.principalType === "TENANT_ADMIN") {
      await conn.query(
        "UPDATE `tenants` SET `AdminPasswordHash` = ? WHERE `DbId` = ?",
        [hash, principal.principalId]
      );
    }
  }

  async verifyOwnerPassword(ownerId, currentPassword) {
    const [rows] = await pool.query(
      "SELECT `PasswordHash`, `Email`, `FullName` FROM `owner_users` WHERE `OwnerId` = ? AND `Status` = 'active' LIMIT 1",
      [Number(ownerId)]
    );
    const owner = rows[0];
    if (!owner) {
      const err = new Error("Owner account not found.");
      err.statusCode = 404;
      throw err;
    }
    if (!currentPassword || !owner.PasswordHash) {
      const err = new Error("Current password is required.");
      err.statusCode = 400;
      throw err;
    }
    const ok = await bcrypt.compare(currentPassword, owner.PasswordHash);
    if (!ok) {
      const err = new Error("Current password is incorrect.");
      err.statusCode = 400;
      throw err;
    }
    return owner;
  }

  async getStatus(principalType, principalId) {
    const [totpRows] = await pool.query(
      "SELECT `is_enabled`, `enabled_at` FROM `password_recovery_totp` WHERE `principal_type` = ? AND `principal_id` = ? LIMIT 1",
      [principalType, Number(principalId)]
    );
    const [codeRows] = await pool.query(
      "SELECT COUNT(*) AS remaining FROM `password_recovery_codes` WHERE `principal_type` = ? AND `principal_id` = ? AND `used_at` IS NULL",
      [principalType, Number(principalId)]
    );
    const [hintRows] = await pool.query(
      "SELECT `code_hint`, `used_at` FROM `password_recovery_codes` WHERE `principal_type` = ? AND `principal_id` = ? ORDER BY `id` ASC",
      [principalType, Number(principalId)]
    );
    return {
      totpEnabled: Boolean(totpRows[0]?.is_enabled),
      totpEnabledAt: totpRows[0]?.enabled_at || null,
      unusedCodesCount: Number(codeRows[0]?.remaining || 0),
      codesSummary: hintRows.map((r) => ({ hint: r.code_hint, used: Boolean(r.used_at) })),
    };
  }

  async setupTotp(principalType, principalId, accountEmail) {
    const secret = generateTotpSecret(20);
    const { secretEnc, iv, authTag } = encryptSecret(secret);
    await pool.query(
      `INSERT INTO \`password_recovery_totp\`
       (\`principal_type\`, \`principal_id\`, \`secret_enc\`, \`iv\`, \`auth_tag\`, \`is_enabled\`, \`last_used_counter\`, \`enabled_at\`)
       VALUES (?, ?, ?, ?, ?, 0, NULL, NULL)
       ON DUPLICATE KEY UPDATE
         \`secret_enc\` = VALUES(\`secret_enc\`),
         \`iv\` = VALUES(\`iv\`),
         \`auth_tag\` = VALUES(\`auth_tag\`),
         \`is_enabled\` = 0,
         \`last_used_counter\` = NULL,
         \`enabled_at\` = NULL`,
      [principalType, Number(principalId), secretEnc, iv, authTag]
    );
    return {
      secret,
      otpauthUri: buildOtpAuthUri({ issuer: "Ignito Experia", account: accountEmail, secret }),
    };
  }

  async confirmTotp(principalType, principalId, code, meta = {}) {
    const [rows] = await pool.query(
      "SELECT `secret_enc`, `iv`, `auth_tag` FROM `password_recovery_totp` WHERE `principal_type` = ? AND `principal_id` = ? LIMIT 1",
      [principalType, Number(principalId)]
    );
    if (!rows.length) {
      const err = new Error("Please start Authenticator App setup first.");
      err.statusCode = 400;
      throw err;
    }
    const secret = decryptSecret(rows[0].secret_enc, rows[0].iv, rows[0].auth_tag);
    const result = verifyTotp(secret, code, { window: 1 });
    if (!result.valid) {
      const err = new Error("Invalid 6-digit authenticator code. Please check your app clock and try again.");
      err.statusCode = 400;
      throw err;
    }
    await pool.query(
      "UPDATE `password_recovery_totp` SET `is_enabled` = 1, `last_used_counter` = ?, `enabled_at` = NOW() WHERE `principal_type` = ? AND `principal_id` = ?",
      [result.counter, principalType, Number(principalId)]
    );
    await this.writeAudit({
      principalType,
      principalId,
      method: "TOTP",
      action: "TOTP_ENABLED",
      success: true,
      actorType: principalType,
      actorId: principalId,
      meta,
    });
    return { enabled: true };
  }

  async disableTotp(principalType, principalId, currentPassword, meta = {}) {
    if (principalType === "OWNER") {
      await this.verifyOwnerPassword(principalId, currentPassword);
    }
    await pool.query(
      "DELETE FROM `password_recovery_totp` WHERE `principal_type` = ? AND `principal_id` = ?",
      [principalType, Number(principalId)]
    );
    await this.writeAudit({
      principalType,
      principalId,
      method: "TOTP",
      action: "TOTP_DISABLED",
      success: true,
      actorType: principalType,
      actorId: principalId,
      meta,
    });
    return { enabled: false };
  }

  async regenerateCodes(principalType, principalId, currentPassword, meta = {}) {
    if (principalType === "OWNER") {
      await this.verifyOwnerPassword(principalId, currentPassword);
    }
    const generated = generateRecoveryCodes(10);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        "DELETE FROM `password_recovery_codes` WHERE `principal_type` = ? AND `principal_id` = ?",
        [principalType, Number(principalId)]
      );
      for (const c of generated) {
        await conn.query(
          `INSERT INTO \`password_recovery_codes\` (\`principal_type\`, \`principal_id\`, \`code_hint\`, \`code_hash\`, \`salt\`)
           VALUES (?, ?, ?, ?, ?)`,
          [principalType, Number(principalId), c.hint, c.hash, c.salt]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    await this.writeAudit({
      principalType,
      principalId,
      method: "RECOVERY_CODE",
      action: "CODES_REGENERATED",
      success: true,
      actorType: principalType,
      actorId: principalId,
      meta,
    });
    return { codes: generated.map((c) => c.plaintext) };
  }

  async resetWithRecoveryCode({ email, code, newPassword, confirmPassword, meta = {} }) {
    const em = cleanEmail(email);
    await this.assertNotLocked(em);
    validateNewPassword(newPassword, confirmPassword);

    const principal = await this.findPrincipalByEmail(em);
    if (!principal) {
      await this.writeAudit({ emailAttempted: em, method: "RECOVERY_CODE", action: "RESET_VERIFY", success: false, meta });
      const err = new Error(GENERIC_VERIFY_ERROR);
      err.statusCode = 400;
      throw err;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(
        `SELECT \`id\`, \`code_hash\`, \`salt\`
         FROM \`password_recovery_codes\`
         WHERE \`principal_type\` = ? AND \`principal_id\` = ? AND \`used_at\` IS NULL
         FOR UPDATE`,
        [principal.principalType, principal.principalId]
      );
      const match = rows.find((r) => verifyHashedCode(code, r.code_hash, r.salt));
      if (!match) {
        await conn.rollback();
        await this.writeAudit({
          principalType: principal.principalType,
          principalId: principal.principalId,
          emailAttempted: em,
          method: "RECOVERY_CODE",
          action: "RESET_VERIFY",
          success: false,
          meta,
        });
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      const [burn] = await conn.query(
        "UPDATE `password_recovery_codes` SET `used_at` = NOW() WHERE `id` = ? AND `used_at` IS NULL",
        [match.id]
      );
      if (burn.affectedRows !== 1) {
        await conn.rollback();
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      await this.updatePrincipalPassword(conn, principal, newPassword);
      await conn.commit();
    } catch (err) {
      try { await conn.rollback(); } catch {}
      throw err;
    } finally {
      conn.release();
    }

    await this.writeAudit({
      principalType: principal.principalType,
      principalId: principal.principalId,
      emailAttempted: em,
      method: "RECOVERY_CODE",
      action: "RESET_VERIFY",
      success: true,
      meta,
    });
    return { success: true, message: "Password reset successfully. You can now sign in with your new password." };
  }

  async resetWithTotp({ email, code, newPassword, confirmPassword, meta = {} }) {
    const em = cleanEmail(email);
    await this.assertNotLocked(em);
    validateNewPassword(newPassword, confirmPassword);

    const principal = await this.findPrincipalByEmail(em);
    if (!principal) {
      await this.writeAudit({ emailAttempted: em, method: "TOTP", action: "RESET_VERIFY", success: false, meta });
      const err = new Error(GENERIC_VERIFY_ERROR);
      err.statusCode = 400;
      throw err;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(
        `SELECT \`id\`, \`secret_enc\`, \`iv\`, \`auth_tag\`, \`last_used_counter\`
         FROM \`password_recovery_totp\`
         WHERE \`principal_type\` = ? AND \`principal_id\` = ? AND \`is_enabled\` = 1
         FOR UPDATE`,
        [principal.principalType, principal.principalId]
      );
      if (!rows.length) {
        await conn.rollback();
        await this.writeAudit({
          principalType: principal.principalType,
          principalId: principal.principalId,
          emailAttempted: em,
          method: "TOTP",
          action: "RESET_VERIFY",
          success: false,
          meta,
        });
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      const secret = decryptSecret(rows[0].secret_enc, rows[0].iv, rows[0].auth_tag);
      const check = verifyTotp(secret, code, { window: 1, lastUsedCounter: rows[0].last_used_counter });
      if (!check.valid) {
        await conn.rollback();
        await this.writeAudit({
          principalType: principal.principalType,
          principalId: principal.principalId,
          emailAttempted: em,
          method: "TOTP",
          action: "RESET_VERIFY",
          success: false,
          meta,
        });
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      await conn.query(
        "UPDATE `password_recovery_totp` SET `last_used_counter` = ? WHERE `id` = ?",
        [check.counter, rows[0].id]
      );
      await this.updatePrincipalPassword(conn, principal, newPassword);
      await conn.commit();
    } catch (err) {
      try { await conn.rollback(); } catch {}
      throw err;
    } finally {
      conn.release();
    }

    await this.writeAudit({
      principalType: principal.principalType,
      principalId: principal.principalId,
      emailAttempted: em,
      method: "TOTP",
      action: "RESET_VERIFY",
      success: true,
      meta,
    });
    return { success: true, message: "Password reset successfully. You can now sign in with your new password." };
  }

  async createResetRequest({ email, reason = "", meta = {} }) {
    const em = cleanEmail(email);
    const ref = generateRequestRef();
    if (!em) {
      const err = new Error("Email address is required.");
      err.statusCode = 400;
      throw err;
    }

    const principal = await this.findPrincipalByEmail(em);
    // Do not leak whether account exists or is an Owner. Only Tenant Admins enter the Owner approval queue.
    if (principal && principal.principalType === "TENANT_ADMIN") {
      const [existing] = await pool.query(
        `SELECT \`request_code\` FROM \`password_reset_requests\`
         WHERE \`principal_type\` = ? AND \`principal_id\` = ? AND \`status\` = 'PENDING'
         LIMIT 1`,
        [principal.principalType, principal.principalId]
      );
      if (existing.length === 0) {
        await pool.query(
          `INSERT INTO \`password_reset_requests\`
           (\`request_code\`, \`principal_type\`, \`principal_id\`, \`tenant_id\`, \`email_snapshot\`, \`name_snapshot\`, \`reason\`, \`status\`)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
          [
            ref,
            principal.principalType,
            principal.principalId,
            principal.tenantId,
            principal.email,
            principal.fullName,
            String(reason || "").trim().slice(0, 500) || null,
          ]
        );
      }
      await this.writeAudit({
        principalType: principal.principalType,
        principalId: principal.principalId,
        emailAttempted: em,
        method: "ADMIN_APPROVAL",
        action: "REQUEST_CREATED",
        success: true,
        meta,
      });
    } else {
      await this.writeAudit({
        emailAttempted: em,
        method: "ADMIN_APPROVAL",
        action: "REQUEST_CREATED",
        success: false,
        meta,
      });
    }

    return {
      success: true,
      requestRef: ref,
      message:
        "If an eligible university administrator account matches that email, a reset request has been sent to the Platform Owner. Once approved, enter the 15-minute reset code under 'Use Approval Code'. (Platform Owners locked out of both Recovery Codes and Authenticator App should use the local server CLI script.)",
    };
  }

  async resetWithApprovalCode({ email, code, newPassword, confirmPassword, meta = {} }) {
    const em = cleanEmail(email);
    await this.assertNotLocked(em);
    validateNewPassword(newPassword, confirmPassword);

    const principal = await this.findPrincipalByEmail(em);
    if (!principal) {
      await this.writeAudit({ emailAttempted: em, method: "ADMIN_APPROVAL", action: "RESET_VERIFY", success: false, meta });
      const err = new Error(GENERIC_VERIFY_ERROR);
      err.statusCode = 400;
      throw err;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(
        `SELECT \`id\`, \`reset_code_hash\`, \`reset_code_salt\`, \`reset_code_expires_at\`
         FROM \`password_reset_requests\`
         WHERE \`principal_type\` = ? AND \`principal_id\` = ?
           AND \`status\` = 'APPROVED'
           AND \`reset_code_expires_at\` > NOW()
         FOR UPDATE`,
        [principal.principalType, principal.principalId]
      );
      const match = rows.find((r) => verifyHashedCode(code, r.reset_code_hash, r.reset_code_salt));
      if (!match) {
        await conn.rollback();
        await this.writeAudit({
          principalType: principal.principalType,
          principalId: principal.principalId,
          emailAttempted: em,
          method: "ADMIN_APPROVAL",
          action: "RESET_VERIFY",
          success: false,
          meta,
        });
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      const [burn] = await conn.query(
        "UPDATE `password_reset_requests` SET `status` = 'USED', `used_at` = NOW() WHERE `id` = ? AND `status` = 'APPROVED'",
        [match.id]
      );
      if (burn.affectedRows !== 1) {
        await conn.rollback();
        const err = new Error(GENERIC_VERIFY_ERROR);
        err.statusCode = 400;
        throw err;
      }

      await this.updatePrincipalPassword(conn, principal, newPassword);
      await conn.commit();
    } catch (err) {
      try { await conn.rollback(); } catch {}
      throw err;
    } finally {
      conn.release();
    }

    await this.writeAudit({
      principalType: principal.principalType,
      principalId: principal.principalId,
      emailAttempted: em,
      method: "ADMIN_APPROVAL",
      action: "RESET_VERIFY",
      success: true,
      meta,
    });
    return { success: true, message: "Password reset successfully. You can now sign in with your new password." };
  }

  async listResetRequests() {
    const [rows] = await pool.query(
      `SELECT \`id\`, \`request_code\`, \`principal_type\`, \`principal_id\`, \`tenant_id\`,
              \`email_snapshot\`, \`name_snapshot\`, \`reason\`, \`status\`,
              \`reset_code_expires_at\`, \`created_at\`, \`updated_at\`, \`used_at\`
       FROM \`password_reset_requests\`
       ORDER BY FIELD(\`status\`, 'PENDING', 'APPROVED', 'USED', 'REJECTED', 'EXPIRED'), \`created_at\` DESC
       LIMIT 100`
    );
    return rows.map((r) => ({
      id: r.id,
      requestCode: r.request_code,
      principalType: r.principal_type,
      principalId: r.principal_id,
      tenantId: r.tenant_id,
      email: r.email_snapshot,
      name: r.name_snapshot,
      reason: r.reason || "",
      status: r.status,
      expiresAt: r.reset_code_expires_at,
      createdAt: r.created_at,
      usedAt: r.used_at,
    }));
  }

  async approveResetRequest(requestId, ownerAuth, meta = {}) {
    const { plaintext, hash, salt } = generateApprovalResetCode();
    const [res] = await pool.query(
      `UPDATE \`password_reset_requests\`
       SET \`status\` = 'APPROVED',
           \`reset_code_hash\` = ?,
           \`reset_code_salt\` = ?,
           \`reset_code_expires_at\` = DATE_ADD(NOW(), INTERVAL ? MINUTE),
           \`approved_by_type\` = 'OWNER',
           \`approved_by_id\` = ?
       WHERE \`id\` = ? AND \`status\` IN ('PENDING', 'APPROVED')`,
      [hash, salt, APPROVAL_TTL_MINUTES, ownerAuth?.ownerId || null, Number(requestId)]
    );
    if (res.affectedRows !== 1) {
      const err = new Error("Reset request not found or already used/rejected.");
      err.statusCode = 404;
      throw err;
    }
    await this.writeAudit({
      method: "ADMIN_APPROVAL",
      action: "REQUEST_APPROVED",
      success: true,
      actorType: "OWNER",
      actorId: ownerAuth?.ownerId || null,
      meta,
    });
    return {
      resetCode: plaintext,
      expiresInMinutes: APPROVAL_TTL_MINUTES,
    };
  }

  async rejectResetRequest(requestId, ownerAuth, meta = {}) {
    const [res] = await pool.query(
      `UPDATE \`password_reset_requests\`
       SET \`status\` = 'REJECTED',
           \`approved_by_type\` = 'OWNER',
           \`approved_by_id\` = ?
       WHERE \`id\` = ? AND \`status\` = 'PENDING'`,
      [ownerAuth?.ownerId || null, Number(requestId)]
    );
    if (res.affectedRows !== 1) {
      const err = new Error("Pending reset request not found.");
      err.statusCode = 404;
      throw err;
    }
    await this.writeAudit({
      method: "ADMIN_APPROVAL",
      action: "REQUEST_REJECTED",
      success: true,
      actorType: "OWNER",
      actorId: ownerAuth?.ownerId || null,
      meta,
    });
    return { success: true };
  }
}

export const passwordRecoveryService = new PasswordRecoveryService();
