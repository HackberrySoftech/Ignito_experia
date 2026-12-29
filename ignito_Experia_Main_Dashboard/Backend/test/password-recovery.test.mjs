import test from "node:test";
import assert from "node:assert/strict";
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateApprovalResetCode,
  generateHotp,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyHashedCode,
  verifyTotp,
} from "../lib/passwordRecoveryCrypto.js";

test("base32 round-trip and RFC 6238 TOTP verification + replay protection", () => {
  const raw = Buffer.from("12345678901234567890", "utf8");
  const encoded = base32Encode(raw);
  assert.deepEqual(base32Decode(encoded), raw);

  // Known RFC 6238 test vector for SHA1 at t=59s (counter = 1)
  assert.equal(generateHotp(encoded, 1, 6), "287082");

  const secret = generateTotpSecret(20);
  const nowMs = 1_700_000_000_000;
  const counter = Math.floor(nowMs / 1000 / 30);
  const code = generateHotp(secret, counter, 6);

  const ok = verifyTotp(secret, code, { nowMs, window: 1 });
  assert.equal(ok.valid, true);
  assert.equal(ok.counter, counter);

  // Replay rejected when counter <= lastUsedCounter
  const replay = verifyTotp(secret, code, { nowMs, window: 1, lastUsedCounter: counter });
  assert.equal(replay.valid, false);

  // ±1 step drift tolerated
  const prevCode = generateHotp(secret, counter - 1, 6);
  assert.equal(verifyTotp(secret, prevCode, { nowMs, window: 1 }).valid, true);

  // Wrong code rejected
  assert.equal(verifyTotp(secret, "000000", { nowMs, window: 1 }).valid, false);

  const uri = buildOtpAuthUri({ issuer: "Ignito Experia", account: "owner@ignito.com", secret });
  assert.ok(uri.startsWith("otpauth://totp/"));
  assert.ok(uri.includes(`secret=${secret}`));
});

test("AES-256-GCM encryption round-trips and rejects tampering", () => {
  const secret = generateTotpSecret(20);
  const enc = encryptSecret(secret);
  assert.equal(decryptSecret(enc.secretEnc, enc.iv, enc.authTag), secret);

  const tampered = Buffer.from(enc.authTag, "base64");
  tampered[0] ^= 0xff;
  assert.throws(() => decryptSecret(enc.secretEnc, enc.iv, tampered.toString("base64")));
});

test("recovery codes and approval reset codes generate uniquely and verify case-insensitively", () => {
  const codes = generateRecoveryCodes(10);
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes.map((c) => c.plaintext)).size, 10);

  for (const c of codes) {
    assert.match(c.plaintext, /^IGN-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(c.hint.length, 4);
    assert.equal(verifyHashedCode(c.plaintext, c.hash, c.salt), true);
    assert.equal(verifyHashedCode(c.plaintext.toLowerCase().replace(/-/g, ""), c.hash, c.salt), true);
    assert.equal(verifyHashedCode("IGN-AAAA-BBBB", c.hash, c.salt), false);
  }

  const approval = generateApprovalResetCode();
  assert.match(approval.plaintext, /^RST-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(verifyHashedCode(approval.plaintext, approval.hash, approval.salt), true);
});
