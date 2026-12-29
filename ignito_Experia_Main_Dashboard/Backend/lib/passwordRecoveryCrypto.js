/**
 * Pure Node.js crypto helpers for non-email / non-SMS password recovery:
 *  - RFC 6238 TOTP (Base32, HOTP/TOTP, ±1 step window, constant-time verify)
 *  - AES-256-GCM secret encryption at rest
 *  - One-time Recovery Codes (IGN-XXXX-XXXX) with per-code salted SHA-256 hashes
 *  - Admin-approved Reset Codes (RST-XXXX-XXXX, 15-min TTL) with salted SHA-256 hashes
 */
import crypto from "crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // excludes ambiguous 0/O/1/I
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

function getEncryptionKey() {
  const configured = String(process.env.RECOVERY_ENCRYPTION_KEY || "").trim();
  const fallback = String(process.env.JWT_SECRET || "owner-secret-change-in-production");
  const material = configured || fallback;
  return crypto.createHash("sha256").update(material).digest(); // 32 bytes for AES-256-GCM
}

export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(str) {
  const cleaned = String(str || "")
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function generateTotpSecret(byteLength = 20) {
  return base32Encode(crypto.randomBytes(byteLength));
}

export function buildOtpAuthUri({ issuer = "Ignito Experia", account, secret }) {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function generateHotp(secretBase32, counter, digits = TOTP_DIGITS) {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);
  const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 10 ** digits).padStart(digits, "0");
}

export function verifyTotp(secretBase32, token, options = {}) {
  const clean = String(token || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(clean)) return { valid: false, counter: null };

  const nowMs = options.nowMs ?? Date.now();
  const window = options.window ?? 1;
  const lastUsedCounter = options.lastUsedCounter ?? null;
  const currentCounter = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  const tokenBuf = Buffer.from(clean, "utf8");

  for (let delta = -window; delta <= window; delta++) {
    const candidateCounter = currentCounter + delta;
    if (candidateCounter < 0) continue;
    if (lastUsedCounter !== null && candidateCounter <= Number(lastUsedCounter)) continue;

    const expected = generateHotp(secretBase32, candidateCounter);
    const expectedBuf = Buffer.from(expected, "utf8");
    if (expectedBuf.length === tokenBuf.length && crypto.timingSafeEqual(expectedBuf, tokenBuf)) {
      return { valid: true, counter: candidateCounter };
    }
  }

  return { valid: false, counter: null };
}

export function encryptSecret(plaintext) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    secretEnc: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
  };
}

export function decryptSecret(secretEnc, iv, authTag) {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(authTag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(secretEnc, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function randomChars(length) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function normalizeCode(code) {
  return String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function hashCode(code, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const normalized = normalizeCode(code);
  const hash = crypto.createHash("sha256").update(`${salt}:${normalized}`).digest("hex");
  return { hash, salt };
}

export function verifyHashedCode(inputCode, storedHash, saltHex) {
  if (!inputCode || !storedHash || !saltHex) return false;
  const { hash } = hashCode(inputCode, saltHex);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function generateRecoveryCodes(count = 10) {
  const seen = new Set();
  const codes = [];
  while (codes.length < count) {
    const raw = `IGN-${randomChars(4)}-${randomChars(4)}`;
    if (seen.has(raw)) continue;
    seen.add(raw);
    const { hash, salt } = hashCode(raw);
    codes.push({
      plaintext: raw,
      hint: raw.slice(-4),
      hash,
      salt,
    });
  }
  return codes;
}

export function generateApprovalResetCode() {
  const plaintext = `RST-${randomChars(4)}-${randomChars(4)}`;
  const { hash, salt } = hashCode(plaintext);
  return { plaintext, hash, salt };
}

export function generateRequestRef() {
  return `REQ-${randomChars(6)}`;
}
