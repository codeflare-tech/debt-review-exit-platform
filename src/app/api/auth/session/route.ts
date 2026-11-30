import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("dre_session")?.value;
  if (!token) return NextResponse.json({ authenticated: false });
  const payload = verifySessionToken(token);
  if (!payload) return NextResponse.json({ authenticated: false });
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { fullName: true },
  });
  return NextResponse.json({
    authenticated: true,
    user: {
      id: payload.userId,
      email: payload.email,
      fullName: user?.fullName ?? null,
      role: payload.role,
    },
  });
}
