import { NextRequest, NextResponse } from "next/server";
import { listPackagesWithFeatures, type PackageUpdateInput } from "@/lib/data";
import { verifySessionToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Shape returned to both public and admin consumers.
function toView(p: Awaited<ReturnType<typeof listPackagesWithFeatures>>[number]) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    tier: p.tier ?? "",
    price: p.priceCents / 100,
    priceCents: p.priceCents,
    currency: p.currency,
    description: p.description ?? "",
    targetServiceWeeks: p.targetServiceWeeks ?? 0,
    durationLabel: p.durationLabel ?? "",
    featured: p.isFeatured,
    features: p.packageFeatures.map((f) => f.feature),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function isAdmin(req: NextRequest): boolean {
  const token = req.cookies.get("dre_session")?.value;
  if (!token) return false;
  const payload = verifySessionToken(token);
  if (!payload) return false;
  return payload.role === "super_admin" || payload.role === "administrator";
}

// GET — public read (safe)
export async function GET() {
  try {
    const rows = await listPackagesWithFeatures();
    return NextResponse.json({ ok: true, packages: rows.map(toView) });
  } catch (err) {
    console.error("packages GET error", err);
    return NextResponse.json({ ok: false, error: "Could not load packages." }, { status: 500 });
  }
}

// PUT — admin write. Body: { packages: PackageUpdateInput[] } keyed by slug.
export async function PUT(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ ok: false, error: "Administrator session required." }, { status: 401 });
  }
  try {
    const body = await req.json();
    const incoming = body?.packages;
    if (!Array.isArray(incoming)) {
      return NextResponse.json({ ok: false, error: "Expected a packages array." }, { status: 400 });
    }
    const { savePackage } = await import("@/lib/data");
    const saved: ReturnType<typeof toView>[] = [];
    for (const item of incoming) {
      if (!item || typeof item.slug !== "string") continue;
      const features = Array.isArray(item.features)
        ? item.features.filter((f: unknown): f is string => typeof f === "string").map((f: string) => f.trim()).filter(Boolean)
        : [];
      const input: PackageUpdateInput = {
        name: String(item.name ?? "").trim(),
        tier: String(item.tier ?? "").trim(),
        priceCents: Math.max(0, Math.round(Number(item.priceCents) || 0)),
        targetServiceWeeks: Math.max(0, Math.round(Number(item.targetServiceWeeks) || 0)),
        durationLabel: String(item.durationLabel ?? "").trim(),
        description: String(item.description ?? "").trim(),
        isFeatured: Boolean(item.featured),
        features,
      };
      const row = await savePackage(item.slug, input);
      if (row) saved.push(toView(row));
    }
    return NextResponse.json({ ok: true, packages: saved, savedAt: new Date().toISOString() });
  } catch (err) {
    console.error("packages PUT error", err);
    return NextResponse.json({ ok: false, error: "Could not save packages." }, { status: 500 });
  }
}
