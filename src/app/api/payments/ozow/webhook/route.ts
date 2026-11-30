import { NextRequest, NextResponse } from "next/server";
import {
  findOrderByPaymentReference,
  claimPaymentNotification,
  applyVerifiedPayment,
} from "@/lib/data";
import { getOzowConfig } from "@/lib/payments/config";
import { verifyNotifyHash } from "@/lib/payments/signature";
import { mapOzowStatus } from "@/lib/payments/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ozow POSTs form-encoded data to this PUBLIC url. Anyone can call it. The
// SHA512 hash is the only thing that makes a notification genuinely Ozow's.
export async function POST(req: NextRequest) {
  const cfg = getOzowConfig();
  if (!cfg) return new NextResponse("not configured", { status: 503 });

  const raw = await req.text();
  const params = new URLSearchParams(raw);
  const body: Record<string, string | undefined> = {};
  for (const [k, v] of params.entries()) body[k] = v;

  // 1. Authenticate the notification. Reject BEFORE any state change.
  if (!verifyNotifyHash(body, cfg.privateKey)) {
    console.warn("ozow webhook: invalid hash rejected");
    return new NextResponse("invalid hash", { status: 400 });
  }

  // 2. Site code must be ours (prevents cross-merchant replay).
  if ((body.SiteCode ?? "") !== cfg.siteCode) {
    return new NextResponse("site mismatch", { status: 400 });
  }

  const providerId = body.TransactionId ?? "";
  const reference = body.TransactionReference ?? "";
  const status = body.Status ?? "";
  if (!providerId || !reference || !status) {
    return new NextResponse("missing fields", { status: 400 });
  }

  // 3. Amount & currency must match exactly what we requested.
  const amountStr = body.Amount ?? "";
  const amountCents = /^\d+\.\d{2}$/.test(amountStr)
    ? Math.round(parseFloat(amountStr) * 100)
    : null;
  if ((body.CurrencyCode ?? "") !== "ZAR" || amountCents === null) {
    return new NextResponse("bad amount/currency", { status: 400 });
  }

  const order = await findOrderByPaymentReference(reference);
  if (!order) {
    console.warn("ozow webhook: unknown reference", reference);
    return new NextResponse("unknown reference", { status: 404 });
  }
  if (order.paymentAmountCents !== null && order.paymentAmountCents !== amountCents) {
    console.warn("ozow webhook: amount mismatch", reference, amountCents, order.paymentAmountCents);
    return new NextResponse("amount mismatch", { status: 400 });
  }

  // 4. Idempotency: claim this notification once. Duplicates are acknowledged
  // (200) but never applied again.
  const claimed = await claimPaymentNotification({
    providerId,
    reference: order.reference,
    status,
    amountCents,
    rawHash: body.Hash ?? null,
  });

  if (claimed) {
    const mapped = mapOzowStatus(status);
    if (mapped === "PAID" || mapped === "FAILED" || mapped === "CANCELLED" ||
        mapped === "PROCESSING") {
      await applyVerifiedPayment({
        reference: order.reference,
        status: mapped,
        providerPaymentId: providerId,
        amountCents,
      });
    }
  }

  // Respond fast; acknowledge delivery regardless of duplicate.
  return new NextResponse("OK", { status: 200 });
}
