// Self-contained test of the Ozow hash logic (mirrors src/lib/payments/signature.ts).
// Run with: node scripts/test-payment.mjs
import { createHash, timingSafeEqual, randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const REQUEST_FIELDS = [
  "SiteCode", "CountryCode", "CurrencyCode", "Amount", "TransactionReference",
  "BankReference", "CancelUrl", "ErrorUrl", "SuccessUrl", "NotifyUrl", "IsTest",
];
const NOTIFY_FIELDS = [
  "SiteCode", "TransactionId", "TransactionReference", "Amount", "Status",
  "Optional1", "Optional2", "Optional3", "Optional4", "Optional5",
  "CurrencyCode", "IsTest", "StatusMessage",
];
const sign = (values, key) =>
  createHash("sha512").update((values.join("") + key).toLowerCase()).digest("hex");

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); console.log("  PASS", name); pass++; }
  catch (e) { console.log("  FAIL", name, "-", e.message); fail++; }
}

console.log("Ozow payment logic tests");

test("request hash matches Ozow published example", () => {
  const v = {
    SiteCode: "TSTSTE0001", CountryCode: "ZA", CurrencyCode: "ZAR", Amount: "25.00",
    TransactionReference: "123", BankReference: "ABC123",
    CancelUrl: "https://demo.ozow.com/cancel.aspx",
    ErrorUrl: "https://demo.ozow.com/error.aspx",
    SuccessUrl: "https://demo.ozow.com/success.aspx",
    NotifyUrl: "https://demo.ozow.com/notify.aspx", IsTest: "false",
  };
  const h = sign(REQUEST_FIELDS.map(f => v[f]), "[your private key]");
  assert.equal(h, "6f4a57ab3cfefdad8bae15fa49dfb4ac3ab6e8ef48828ef78a7dc6968df59b0e24671ac05c68aed41bbe182a82660cb7e54ce80a98b5b1e2f33a2a236c5e6d50");
});

const KEY = "test-private-key-abc123";
function makeNotify(overrides = {}) {
  const b = {
    SiteCode: "TSTSTE0001", TransactionId: randomUUID(),
    TransactionReference: "DRP-TEST-1", Amount: "100.00", Status: "Complete",
    Optional1: "", Optional2: "", Optional3: "", Optional4: "", Optional5: "",
    CurrencyCode: "ZAR", IsTest: "True", StatusMessage: "", SubStatus: "Unclassified",
    ...overrides,
  };
  const values = NOTIFY_FIELDS.map(f => b[f] ?? "").filter(x => x !== "");
  b.Hash = sign(values, KEY);
  return b;
}
function verify(body, key) {
  const values = NOTIFY_FIELDS.map(f => body[f] ?? "").filter(x => x !== "");
  const expected = sign(values, key);
  const a = Buffer.from(expected), b = Buffer.from(String(body.Hash ?? "").toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}

test("genuine notification passes verification", () => {
  assert.equal(verify(makeNotify(), KEY), true);
});
test("tampered Amount is rejected", () => {
  const b = makeNotify(); b.Amount = "999.99"; // hash left unchanged
  assert.equal(verify(b, KEY), false);
});
test("tampered Status is rejected", () => {
  const b = makeNotify(); b.Status = "Cancelled";
  assert.equal(verify(b, KEY), false);
});
test("wrong private key is rejected", () => {
  assert.equal(verify(makeNotify(), "wrong-key"), false);
});
test("empty optional fields are skipped in hash", () => {
  const b = makeNotify({ Optional1: "X" });
  assert.equal(verify(b, KEY), true);
  b.Optional1 = "Y";
  assert.equal(verify(b, KEY), false);
});
test("fixed-time compare handles length mismatch safely", () => {
  const b = makeNotify(); b.Hash = "deadbeef";
  assert.equal(verify(b, KEY), false);
});

// Status mapping (mirrors src/lib/payments/status.ts)
function mapStatus(s) {
  switch (s) {
    case "Complete": return "PAID";
    case "Cancelled": return "CANCELLED";
    case "Error": case "Abandoned": return "FAILED";
    case "Pending": case "PendingInvestigation": return "PROCESSING";
    default: return "PROCESSING";
  }
}
test("status mapping covers all documented states", () => {
  assert.equal(mapStatus("Complete"), "PAID");
  assert.equal(mapStatus("Cancelled"), "CANCELLED");
  assert.equal(mapStatus("Error"), "FAILED");
  assert.equal(mapStatus("Abandoned"), "FAILED");
  assert.equal(mapStatus("Pending"), "PROCESSING");
  assert.equal(mapStatus("PendingInvestigation"), "PROCESSING");
  assert.equal(mapStatus("SomethingNew"), "PROCESSING");
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
