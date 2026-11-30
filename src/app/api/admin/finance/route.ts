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
    const invoices = await prisma.invoice.findMany({
      orderBy: { issueDate: "desc" },
      take: 50,
      select: {
        id: true,
        invoiceNumber: true,
        amountCents: true,
        currency: true,
        status: true,
        paymentStatus: true,
        issueDate: true,
        dueDate: true,
        user: {
          select: { fullName: true, email: true },
        },
        packageItem: {
          select: { name: true },
        },
      },
    });

    const totals = invoices.reduce(
      (acc, inv) => {
        acc.totalCents += inv.amountCents ?? 0;
        if (inv.paymentStatus === "overdue" || inv.paymentStatus === "unpaid") {
          acc.outstandingCents += inv.amountCents ?? 0;
        }
        if (inv.paymentStatus === "overdue") {
          acc.overdueCents += inv.amountCents ?? 0;
        }
        return acc;
      },
      { totalCents: 0, outstandingCents: 0, overdueCents: 0 }
    );

    return NextResponse.json({ ok: true, invoices, totals });
  } catch (err) {
    console.error("admin finance GET", err);
    return NextResponse.json({ ok: false, error: "Could not load finance." }, { status: 500 });
  }
}
