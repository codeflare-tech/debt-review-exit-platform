import { NextRequest, NextResponse } from "next/server";
import { findOrder } from "@/lib/data";
import { getOzowTransaction } from "@/lib/payments/ozow";
import { mapOzowStatus, isTerminal } from "@/lib/payments/status";
import type { PaymentStatus } from "@/lib/payments/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — authoritative status for the return page. Ownership via reference +
// email. The `result` query param from the redirect is NEVER trusted; we read
// our own stored state (written only by the verified webhook) and, if the
// webhook has not landed yet, ask Ozow directly.
export async function GET(req: NextRequest) {
  const reference = req.nextUrl.searchParams.get("r") ?? "";
  const email = req.nextUrl.searchParams.get("email") ?? "";
  if (!reference || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Reference and email required." }, { status: 400 });
  }

  const order = await findOrder(reference);
  if (!order || order.customerEmail.toLowerCase() !== email.toLowerCase()) {
    return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  }

  let paymentStatus = order.paymentStatus;

  // If still non-terminal, verify against the provider's own API. This is
  // server-side verification — the browser's return URL is not evidence.
  if (!isTerminal(paymentStatus as PaymentStatus) && order.paymentReference) {
    try {
      const tx = await getOzowTransaction(order.paymentReference);
      if (tx) {
        const mapped = mapOzowStatus(tx.status);
        if (mapped === "PAID" || mapped === "FAILED" || mapped === "CANCELLED") {
          paymentStatus = mapped;
        }
      }
    } catch {
      // Provider lookup failed — keep our stored state; never guess.
    }
  }

  return NextResponse.json({
    ok: true,
    status: paymentStatus,
    packageSlug: order.packageSlug,
    reference: order.reference,
    amountCents: order.amountCents,
  });
}
