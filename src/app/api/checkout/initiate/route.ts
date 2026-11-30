import { NextRequest, NextResponse } from "next/server";
import { findOrder, markPaymentInitiated } from "@/lib/data";
import { getOzowConfig } from "@/lib/payments/config";
import { initiateOzowPayment } from "@/lib/payments/ozow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST — initiate a verified payment. The browser supplies ONLY a reference
// and the email on the order (ownership check). Amount is rebuilt from the DB.
export async function POST(req: NextRequest) {
  try {
    const cfg = getOzowConfig();
    if (!cfg) {
      return NextResponse.json(
        { ok: false, error: "Online payments are not configured for this site yet." },
        { status: 503 },
      );
    }

    const body = await req.json();
    const reference = String(body?.reference ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    if (!reference || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: "Reference and email required." }, { status: 400 });
    }

    const order = await findOrder(reference);
    if (!order || order.customerEmail.toLowerCase() !== email) {
      return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    }
    if (order.paymentStatus === "PAID") {
      return NextResponse.json({ ok: true, alreadyPaid: true, redirectUrl: "" });
    }

    // Reject a second initiation while one is already in flight.
    if (order.paymentStatus === "INITIATED" || order.paymentStatus === "PROCESSING") {
      return NextResponse.json({ ok: true, inProgress: true, redirectUrl: "" });
    }

    const { paymentReference, redirectUrl } = await initiateOzowPayment({
      orderReference: reference,
      amountCents: order.amountCents,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
    });

    // Persist intent BEFORE sending the customer to Ozow so a webhook that
    // arrives immediately cannot outrun our own state.
    await markPaymentInitiated({
      reference,
      paymentReference,
      amountCents: order.amountCents,
    });

    return NextResponse.json({ ok: true, redirectUrl });
  } catch (err) {
    console.error("payment initiate error", err);
    const msg = err instanceof Error ? err.message : "Could not start payment.";
    return NextResponse.json({ ok: false, error: msg.startsWith("OZOW_") ? "Payment provider is unavailable. Please try again." : msg }, { status: 500 });
  }
}
