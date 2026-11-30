import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET — list the authenticated user's documents (live from PostgreSQL).
export async function GET(req: NextRequest) {
  const token = req.cookies.get("dre_session")?.value;
  if (!token) {
    return NextResponse.json({ ok: false, error: "Session required." }, { status: 401 });
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "Invalid session." }, { status: 401 });
  }

  try {
    const documents = await prisma.document.findMany({
      where: { clientId: payload.userId },
      orderBy: { uploadedAt: "desc" },
      select: {
        id: true,
        fileName: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
        reviewState: true,
        uploadedAt: true,
      },
    });
    return NextResponse.json({ ok: true, documents });
  } catch (err) {
    console.error("documents GET error", err);
    return NextResponse.json({ ok: false, error: "Could not load documents." }, { status: 500 });
  }
}
