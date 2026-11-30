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
    const cases = await prisma.caseAssignment.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        status: true,
        createdAt: true,
        application: {
          select: {
            id: true,
            referenceNumber: true,
            user: {
              select: {
                fullName: true,
                email: true,
              },
            },
            package: {
              select: {
                name: true,
                tier: true,
                priceCents: true,
              },
            },
          },
        },
        staff: {
          select: {
            userId: true,
            user: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      cases,
    });
  } catch (err) {
    console.error("admin cases GET", err);
    return NextResponse.json({ ok: false, error: "Could not load cases." }, { status: 500 });
  }
}
