import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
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

function safeNum(value: unknown, fallback = 0): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
}

export async function GET(req: NextRequest) {
  const email = adminEmail(req);
  if (!email) {
    return NextResponse.json({ ok: false, error: "Administrator session required." }, { status: 401 });
  }

  try {
    const [caseRows, paymentRows, clientRows, turnoverRows] = await Promise.all([
      prisma.caseAssignment.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { status: true, createdAt: true } }),
      prisma.payment.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { status: true, amountCents: true, createdAt: true } }),
      prisma.user.findMany({ where: { roleId: "client" }, orderBy: { createdAt: "desc" }, take: 100, select: { createdAt: true } }),
      prisma.$queryRaw<{ category: string; reviewedCount: string; avgDays: string; sla: string }[]>
        `SELECT dc.name AS category, COUNT(d.id)::text AS reviewedCount, AVG(EXTRACT(EPOCH FROM (d."reviewedAt" - d.uploaded_at)) / 86400)::text AS avgDays, CASE WHEN AVG(EXTRACT(EPOCH FROM (d."reviewedAt" - d.uploaded_at)) / 86400) <= 2 THEN 'Within 2 days' ELSE 'Within 3 days' END AS sla FROM "Document" d JOIN "DocumentCategory" dc ON dc.id = d."categoryId" WHERE d."reviewedAt" IS NOT NULL GROUP BY dc.name`,
    ]);

    const statusCounts: Record<string, number> = {};
    for (const r of caseRows) {
      statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
    }

    const MONTHLY = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("en-ZA", { month: "short", year: "numeric" });
      let inRange = 0;
      const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      for (const c of caseRows) {
        const t = new Date(c.createdAt).getTime();
        if (t >= start && t < end) inRange++;
      }
      MONTHLY.push({ label, value: inRange });
    }

    const REVENUE = [];
    let cum = 0;
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("en-ZA", { month: "short", year: "numeric" });
      let monthTotal = 0;
      const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      for (const p of paymentRows) {
        const t = new Date(p.createdAt).getTime();
        if (t >= start && t < end) monthTotal += safeNum(p.amountCents, 0);
      }
      cum += monthTotal;
      REVENUE.push({ label, value: cum });
    }

    const totals: Record<string, number> = {};
    for (const r of caseRows) {
      totals[r.status] = (totals[r.status] ?? 0) + 1;
    }
    const statusList = [
      "awaiting_payment", "awaiting_confirmation", "confirmed", "cancelled",
      "active", "in_progress", "in progress", "document review",
      "awaiting approval", "completed", "on hold",
    ];
    const DONUT = statusList
      .map((k) => ({ label: k.replace(/_/g, " "), value: totals[k] ?? 0, key: k }))
      .filter((d) => d.value > 0)
      .map((d) => ({ ...d, key: d.key, value: d.value }));

    const CIRC = 2 * Math.PI * 60;
    const totalCount = statusList.reduce((s, k) => s + (totals[k] ?? 0), 0);
    let running = 0;
    const segments = DONUT.map((d) => {
      const len = (d.value / totalCount) * CIRC;
      const rounded = Number(len.toFixed(2));
      const seg = {
        ...d,
        dash: `${rounded} ${CIRC - rounded}`,
        offset: -running,
        pct: totalCount > 0 ? Math.round((d.value / totalCount) * 100) : 0,
      };
      running += len;
      return seg;
    });

    return NextResponse.json({
      ok: true,
      monthly: MONTHLY,
      revenue: REVENUE,
      donut: segments,
      statusCounts: totals,
      totals: { clients: clientRows.length, cases: caseRows.length, payments: paymentRows.length },
      turnover: turnoverRows,
    });
  } catch (err) {
    console.error("admin reports GET", err);
    return NextResponse.json({ ok: false, error: "Could not load reports." }, { status: 500 });
  }
}
