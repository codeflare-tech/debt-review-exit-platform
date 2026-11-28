import { NextRequest, NextResponse } from "next/server";
import { submitPaymentProof } from "@/lib/data";

export const runtime = "nodejs";

// POST — client confirms they have paid and (optionally) names a proof file.
// No credentials or card data are ever handled here.
export async function POST(req: NextRequest, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const { reference } = await params;
    const body = await req.json();
    const proofName = String(body?.proofName ?? "").trim().slice(0, 200);
    const order = await submitPaymentProof(reference, proofName || "proof submitted");
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    console.error("order proof error", err);
    return NextResponse.json({ ok: false, error: "Could not submit proof of payment." }, { status: 500 });
  }
}
