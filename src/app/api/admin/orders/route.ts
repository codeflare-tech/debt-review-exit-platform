import { NextRequest, NextResponse } from "next/server";
import { listOrders, confirmOrder, cancelOrder } from "@/lib/data";
import { verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function adminEmail(req: NextRequest): string | null {
  const token = req.cookies.get("dre_session")?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  if (payload.role !== "super_admin" && payload.role !== "administrator") return null;
  return payload.email;
}

export async function GET(req: NextRequest) {
  const email = adminEmail(req);
  if (!email) return NextResponse.json({ ok: false, error: "Administrator session required." }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, orders: await listOrders() });
  } catch (err) {
    console.error("admin orders GET", err);
    return NextResponse.json({ ok: false, error: "Could not load orders." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const email = adminEmail(req);
  if (!email) return NextResponse.json({ ok: false, error: "Administrator session required." }, { status: 401 });
  try {
    const body = await req.json();
    const reference = String(body?.reference ?? "");
    const action = String(body?.action ?? "");
    if (!reference) return NextResponse.json({ ok: false, error: "Reference required." }, { status: 400 });
    const order = action === "confirm"
      ? await confirmOrder(reference, email)
      : action === "cancel"
        ? await cancelOrder(reference)
        : null;
    if (!order) return NextResponse.json({ ok: false, error: "Invalid action." }, { status: 400 });
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    console.error("admin orders PATCH", err);
    return NextResponse.json({ ok: false, error: "Could not update order." }, { status: 500 });
  }
}
