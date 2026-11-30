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

export async function GET(req: NextRequest) {
  const email = adminEmail(req);
  if (!email) {
    return NextResponse.json({ ok: false, error: "Administrator session required." }, { status: 401 });
  }

  try {
    const [caseAssignments, documents, users, purchaseOrders, invoices] = await Promise.all([
      prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "CaseAssignment" WHERE "status" IN ('active','in_progress','in progress')`,
      prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "Document" WHERE "reviewState" = 'pending_review'`,
      prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "User" WHERE "roleId" = 'client'`,
      prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "PurchaseOrder" WHERE "status" IN ('awaiting_payment','awaiting_confirmation')`,
      prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*)::int AS n FROM "Invoice" WHERE "status" <> 'paid'`,
    ]);

    const [recentOrders, recentInvoices] = await Promise.all([
      prisma.purchaseOrder.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          reference: true,
          packageName: true,
          amountCents: true,
          status: true,
          createdAt: true,
          customerName: true,
        },
      }),
      prisma.invoice.findMany({
        orderBy: { issueDate: "desc" },
        take: 6,
        select: {
          invoiceNumber: true,
          amountCents: true,
          status: true,
          paymentStatus: true,
          issueDate: true,
          user: {
            select: { fullName: true },
          },
          packageItem: {
            select: { name: true },
          },
        },
      }),
    ]);

    const totalRevenue = recentOrders.reduce((sum, o) => sum + (o.amountCents ?? 0), 0);

    return NextResponse.json({
      ok: true,
      stats: {
        activeCases: caseAssignments[0].n,
        pendingDocuments: documents[0].n,
        clients: users[0].n,
        revenueCents: totalRevenue,
        pendingOrders: purchaseOrders[0].n,
        pendingInvoices: invoices[0].n,
      },
      recentOrders,
      recentInvoices,
    });
  } catch (err) {
    console.error("admin dashboard GET", err);
    return NextResponse.json({ ok: false, error: "Could not load dashboard." }, { status: 500 });
  }
}
