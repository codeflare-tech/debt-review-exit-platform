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
    const documents = await prisma.document.findMany({
      orderBy: { uploadedAt: "desc" },
      take: 100,
      select: {
        id: true,
        fileName: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        reviewState: true,
        uploadedAt: true,
        client: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      documents,
    });
  } catch (err) {
    console.error("admin documents GET", err);
    return NextResponse.json({ ok: false, error: "Could not load documents." }, { status: 500 });
  }
}
