import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { createMessage } from "@/lib/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function requireUser(req: NextRequest) {
  const token = req.cookies.get("dre_session")?.value;
  if (!token) return null;
  const payload = verifySessionToken(token);
  return payload;
}

// GET — list the authenticated user's messages (received + sent).
export async function GET(req: NextRequest) {
  const payload = requireUser(req);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "Session required." }, { status: 401 });
  }
  try {
    const messages = await prisma.message.findMany({
      where: {
        OR: [{ recipientId: payload.userId }, { senderId: payload.userId }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        sender: { select: { id: true, fullName: true, email: true } },
        recipient: { select: { id: true, fullName: true, email: true } },
      },
    });
    return NextResponse.json({ ok: true, messages });
  } catch (err) {
    console.error("messages GET error", err);
    return NextResponse.json({ ok: false, error: "Could not load messages." }, { status: 500 });
  }
}

// POST — create a message (replaces the deprecated demo-only "Send").
export async function POST(req: NextRequest) {
  const payload = requireUser(req);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "Session required." }, { status: 401 });
  }
  try {
    const body = await req.json();
    const { recipientId, body: text } = body ?? {};
    if (!recipientId || typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ ok: false, error: "Recipient and body are required." }, { status: 400 });
    }
    const message = await createMessage({
      applicationId: "",
      senderId: payload.userId,
      recipientId,
      body: text.trim(),
    });
    return NextResponse.json({ ok: true, message });
  } catch (err) {
    console.error("messages POST error", err);
    return NextResponse.json({ ok: false, error: "Could not send message." }, { status: 500 });
  }
}
