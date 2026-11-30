// ============================================================
// Ozow Payments API client — server only.
// Creates a hosted payment request; the customer is redirected to
// Ozow's page where they authorise inside their own banking app.
// ============================================================
import { randomUUID } from "node:crypto";
import { getOzowConfig, type OzowConfig } from "./config";
import { buildRequestHash } from "./signature";

export type InitiateResult = {
  paymentReference: string;
  redirectUrl: string;
};

function randSuffix(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
}

export function bankReferenceFor(reference: string): string {
  // Only alphanumeric, spaces and dashes; max 20 chars (Ozow constraint).
  return `DR-${reference.replace(/[^A-Za-z0-9-]/g, "").slice(0, 17)}`;
}

export async function initiateOzowPayment(input: {
  orderReference: string;
  amountCents: number;
  customerName: string;
  customerEmail: string;
}): Promise<InitiateResult> {
  const cfg: OzowConfig | null = getOzowConfig();
  if (!cfg) throw new Error("OZOW_NOT_CONFIGURED");

  // Amount comes from the trusted server-side order total, in RAND with
  // exactly two decimals. Never accept an amount from the browser.
  const amount = (input.amountCents / 100).toFixed(2);
  const paymentReference = `${input.orderReference.replace(/[^A-Za-z0-9-]/g, "").slice(0, 32)}-${randSuffix()}`;
  const bankReference = bankReferenceFor(input.orderReference);
  const cancelUrl = `${cfg.origin}/checkout/return?result=cancelled&r=${encodeURIComponent(input.orderReference)}`;
  const errorUrl = `${cfg.origin}/checkout/return?result=failed&r=${encodeURIComponent(input.orderReference)}`;
  const successUrl = `${cfg.origin}/checkout/return?result=success&r=${encodeURIComponent(input.orderReference)}`;
  const notifyUrl = `${cfg.origin}/api/payments/ozow/webhook`;
  const isTest = String(cfg.isTest); // "true" | "false" — included in hash

  const hashCheck = buildRequestHash({
    SiteCode: cfg.siteCode,
    CountryCode: "ZA",
    CurrencyCode: "ZAR",
    Amount: amount,
    TransactionReference: paymentReference,
    BankReference: bankReference,
    CancelUrl: cancelUrl,
    ErrorUrl: errorUrl,
    SuccessUrl: successUrl,
    NotifyUrl: notifyUrl,
    IsTest: isTest,
  }, cfg.privateKey);

  const res = await fetch(`${cfg.apiBase}/postpaymentrequest`, {
    method: "POST",
    headers: {
      "ApiKey": cfg.apiKey,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify({
      siteCode: cfg.siteCode,
      countryCode: "ZA",
      currencyCode: "ZAR",
      amount,
      transactionReference: paymentReference,
      bankReference,
      customer: input.customerName.slice(0, 100),
      cancelUrl,
      errorUrl,
      successUrl,
      notifyUrl,
      isTest: cfg.isTest,
      hashCheck,
      // The bank is chosen by the customer on Ozow's hosted page; we do not
      // fabricate app deep-links. Ozow performs the genuine banking-app handoff.
    }),
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`OZOW_HTTP_${res.status}`);
  const data = (await res.json()) as {
    paymentRequestId: string | null;
    url: string | null;
    errorMessage: string | null;
  };

  // Ozow returns HTTP 200 even for a rejected request. The url is the signal.
  if (!data.url || data.errorMessage) {
    throw new Error(`OZOW_REJECTED: ${data.errorMessage ?? "no url"}`);
  }
  return { paymentReference, redirectUrl: data.url };
}

export async function getOzowTransaction(reference: string): Promise<{ status: string; amount: string } | null> {
  const cfg = getOzowConfig();
  if (!cfg) return null;
  // isTest must match how the payment was created, or test transactions
  // simply won't be returned.
  const url = `${cfg.apiBase}/GetTransactionByReference?siteCode=${encodeURIComponent(cfg.siteCode)}&transactionReference=${encodeURIComponent(reference)}&isTest=${cfg.isTest}`;
  const res = await fetch(url, {
    headers: { "ApiKey": cfg.apiKey, "Accept": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  // The API returns an ARRAY of TransactionModel (up to 10).
  const data = (await res.json()) as Array<{ status?: string; amount?: string }> | null;
  if (!Array.isArray(data) || data.length === 0) return null;
  const tx = data[data.length - 1]; // most recent result for this reference
  if (!tx?.status) return null;
  return { status: String(tx.status), amount: String(tx.amount ?? "") };
}
