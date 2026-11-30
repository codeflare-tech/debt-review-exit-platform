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
    const clients = await prisma.user.findMany({
      where: { roleId: "client" },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        fullName: true,
        email: true,
        roleId: true,
        isActive: true,
        isSuspended: true,
        failedLoginCount: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      clients,
    });
  } catch (err) {
    console.error("admin clients GET", err);
    return NextResponse.json({ ok: false, error: "Could not load clients." }, { status: 500 });
  }
}
