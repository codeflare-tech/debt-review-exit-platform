// ============================================================
// Ozow SHA512 hash signing/verification — exact field order.
// Verified against Ozow's published worked example.
// ============================================================
import { createHash, timingSafeEqual } from "node:crypto";

// Request hash order (Step 1 of Hosted Checkout). Tokens excluded.
const REQUEST_FIELDS = [
  "SiteCode", "CountryCode", "CurrencyCode", "Amount", "TransactionReference",
  "BankReference", "CancelUrl", "ErrorUrl", "SuccessUrl", "NotifyUrl", "IsTest",
] as const;

// Notification hash order — DIFFERENT from request, empty fields skipped,
// SubStatus and Hash are never included.
const NOTIFY_FIELDS = [
  "SiteCode", "TransactionId", "TransactionReference", "Amount", "Status",
  "Optional1", "Optional2", "Optional3", "Optional4", "Optional5",
  "CurrencyCode", "IsTest", "StatusMessage",
] as const;

function sign(values: string[], privateKey: string): string {
  return createHash("sha512")
    .update((values.join("") + privateKey).toLowerCase())
    .digest("hex");
}

export function buildRequestHash(
  v: Record<(typeof REQUEST_FIELDS)[number], string>,
  privateKey: string,
): string {
  return sign(REQUEST_FIELDS.map((f) => v[f]), privateKey);
}

export function verifyNotifyHash(
  body: Record<string, string | undefined>,
  privateKey: string,
): boolean {
  const values = NOTIFY_FIELDS.map((f) => (body[f] ?? ""))
    .filter((value) => value !== "");
  const expected = sign(values, privateKey);
  const received = String(body.Hash ?? "").toLowerCase();
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
