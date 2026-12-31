import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Too many login attempts. Please wait a few minutes.", 429);
    }

    const body = await request.json();
    const data = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: data.email },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        avatarUrl: true,
        passwordHash: true,
        isActive: true,
        xp: true,
        level: true,
        contestRating: true,
      },
    });

    if (!user || !user.passwordHash || !user.isActive) {
      return jsonError("Invalid email or password", 401);
    }

    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) {
      return jsonError("Invalid email or password", 401);
    }

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ipAddress: ip,
    });

    const { passwordHash: _, isActive: __, ...safeUser } = user;
    return NextResponse.json({ user: safeUser });
  } catch (error) {
    return handleApiError(error);
  }
}
