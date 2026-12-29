import rateLimit from "express-rate-limit";
import { passwordRecoveryService } from "../services/PasswordRecoveryService.js";

const requestMeta = (req) => ({
  ip: req.ip || req.headers["x-forwarded-for"] || "",
  userAgent: req.headers["user-agent"] || "",
});

const sendErr = (res, err, fallback = "Password recovery request failed") => {
  const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  return res.status(status).json({
    success: false,
    message: err?.message || fallback,
  });
};

export const recoveryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password recovery attempts from this IP. Please try again in 15 minutes.",
  },
});

// ── Public Login-Screen Recovery Endpoints ──────────────────────────────────

export async function resetWithCodeHandler(req, res) {
  try {
    const { email, code, newPassword, confirmPassword } = req.body || {};
    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: "Email, recovery code, and new password are required." });
    }
    const result = await passwordRecoveryService.resetWithRecoveryCode({
      email,
      code,
      newPassword,
      confirmPassword,
      meta: requestMeta(req),
    });
    return res.status(200).json(result);
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function resetWithTotpHandler(req, res) {
  try {
    const { email, code, newPassword, confirmPassword } = req.body || {};
    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: "Email, 6-digit authenticator code, and new password are required." });
    }
    const result = await passwordRecoveryService.resetWithTotp({
      email,
      code,
      newPassword,
      confirmPassword,
      meta: requestMeta(req),
    });
    return res.status(200).json(result);
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function requestResetHandler(req, res) {
  try {
    const { email, reason } = req.body || {};
    if (!email) {
      return res.status(400).json({ success: false, message: "Email address is required." });
    }
    const result = await passwordRecoveryService.createResetRequest({
      email,
      reason,
      meta: requestMeta(req),
    });
    return res.status(200).json(result);
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function resetWithApprovalHandler(req, res) {
  try {
    const { email, code, newPassword, confirmPassword } = req.body || {};
    if (!email || !code || !newPassword) {
      return res.status(400).json({ success: false, message: "Email, approval reset code, and new password are required." });
    }
    const result = await passwordRecoveryService.resetWithApprovalCode({
      email,
      code,
      newPassword,
      confirmPassword,
      meta: requestMeta(req),
    });
    return res.status(200).json(result);
  } catch (err) {
    return sendErr(res, err);
  }
}

// ── Authenticated Owner Self-Service Recovery Setup ─────────────────────────

export async function getRecoveryStatusHandler(req, res) {
  try {
    const ownerId = req.auth?.ownerId;
    if (!ownerId) return res.status(403).json({ success: false, message: "Owner access required." });
    const status = await passwordRecoveryService.getStatus("OWNER", ownerId);
    return res.status(200).json({ success: true, ...status });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function regenerateCodesHandler(req, res) {
  try {
    const ownerId = req.auth?.ownerId;
    if (!ownerId) return res.status(403).json({ success: false, message: "Owner access required." });
    const { currentPassword } = req.body || {};
    const result = await passwordRecoveryService.regenerateCodes("OWNER", ownerId, currentPassword, requestMeta(req));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function setupTotpHandler(req, res) {
  try {
    const ownerId = req.auth?.ownerId;
    const email = req.auth?.email;
    if (!ownerId || !email) return res.status(403).json({ success: false, message: "Owner access required." });
    const result = await passwordRecoveryService.setupTotp("OWNER", ownerId, email);
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function confirmTotpHandler(req, res) {
  try {
    const ownerId = req.auth?.ownerId;
    if (!ownerId) return res.status(403).json({ success: false, message: "Owner access required." });
    const { code } = req.body || {};
    const result = await passwordRecoveryService.confirmTotp("OWNER", ownerId, code, requestMeta(req));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function disableTotpHandler(req, res) {
  try {
    const ownerId = req.auth?.ownerId;
    if (!ownerId) return res.status(403).json({ success: false, message: "Owner access required." });
    const { currentPassword } = req.body || {};
    const result = await passwordRecoveryService.disableTotp("OWNER", ownerId, currentPassword, requestMeta(req));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return sendErr(res, err);
  }
}

// ── Owner Reset Request Approval Queue ──────────────────────────────────────

export async function listResetRequestsHandler(req, res) {
  try {
    const requests = await passwordRecoveryService.listResetRequests();
    return res.status(200).json({ success: true, requests });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function approveResetRequestHandler(req, res) {
  try {
    const result = await passwordRecoveryService.approveResetRequest(req.params.id, req.auth, requestMeta(req));
    return res.status(200).json({ success: true, ...result });
  } catch (err) {
    return sendErr(res, err);
  }
}

export async function rejectResetRequestHandler(req, res) {
  try {
    const result = await passwordRecoveryService.rejectResetRequest(req.params.id, req.auth, requestMeta(req));
    return res.status(200).json(result);
  } catch (err) {
    return sendErr(res, err);
  }
}
