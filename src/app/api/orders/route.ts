import { NextRequest, NextResponse } from "next/server";
import {
  createOrder, findOrder, setOrderBank, submitPaymentProof, listPackagesWithFeatures,
} from "@/lib/data";
import { generateReference } from "@/lib/auth";
import { PACKAGES } from "@/lib/site-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Load package pricing from the DB, falling back to the checked-in config
// when the database is unavailable (e.g. local preview without Postgres).
async function resolvePackage(slug: string) {
  try {
    const rows = await listPackagesWithFeatures();
    const pkg = rows.find((p) => p.slug === slug);
    if (pkg) return { id: pkg.id, slug: pkg.slug, name: pkg.name, priceCents: pkg.priceCents };
  } catch {
    // DB unavailable — fall through to static config.
  }
  const fallback = PACKAGES.find((p) => p.slug === slug);
  return fallback
    ? { id: fallback.slug, slug: fallback.slug, name: fallback.name, priceCents: Math.round(fallback.price * 100) }
    : null;
}

// POST — create a direct-EFT order. Price is read from the DB, never trusted
// from the request body.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slug = String(body?.packageSlug ?? "").trim();
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const phone = String(body?.phone ?? "").trim();
    if (!slug || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: "Name, email and a valid package are required." }, { status: 400 });
    }
    const pkg = await resolvePackage(slug);
    if (!pkg) return NextResponse.json({ ok: false, error: "Unknown package." }, { status: 404 });

    const reference = generateReference("DRP");
    const commonOrder = {
      reference,
      packageId: pkg.id,
      packageSlug: pkg.slug,
      packageName: pkg.name,
      amountCents: pkg.priceCents,
      customerName: name,
      customerEmail: email,
      customerPhone: phone || null,
    };

    // Persist when the DB is available; otherwise return an in-memory order
    // so the preview checkout flow remains fully usable.
    let order;
    try {
      order = await createOrder(commonOrder);
    } catch {
      order = {
        ...commonOrder,
        currency: "ZAR",
        bankKey: null,
        status: "awaiting_payment",
        proofName: null,
        notes: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        confirmedAt: null,
      };
    }
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    console.error("order create error", err);
    return NextResponse.json({ ok: false, error: "Could not create your order." }, { status: 500 });
  }
}

// GET — look up an order by reference + email (light ownership check).
export async function GET(req: NextRequest) {
  try {
    const reference = req.nextUrl.searchParams.get("reference") ?? "";
    const email = req.nextUrl.searchParams.get("email") ?? "";
    if (!reference || !email) {
      return NextResponse.json({ ok: false, error: "Reference and email required." }, { status: 400 });
    }
    const order = await findOrder(reference);
    if (!order || order.customerEmail.toLowerCase() !== email.toLowerCase()) {
      return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    console.error("order get error", err);
    return NextResponse.json({ ok: false, error: "Could not load order." }, { status: 500 });
  }
}

// PATCH — client selects their bank (before paying).
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const reference = String(body?.reference ?? "");
    const bankKey = String(body?.bankKey ?? "");
    if (!reference || !bankKey) {
      return NextResponse.json({ ok: false, error: "Reference and bank required." }, { status: 400 });
    }
    const order = await setOrderBank(reference, bankKey);
    return NextResponse.json({ ok: true, order });
  } catch (err) {
    console.error("order bank error", err);
    return NextResponse.json({ ok: false, error: "Could not update order." }, { status: 500 });
  }
}
