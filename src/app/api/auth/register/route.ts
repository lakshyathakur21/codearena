import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, hashPassword } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Too many registration attempts. Please try again later.", 429);
    }

    const body = await request.json();
    const data = registerSchema.parse(body);

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: data.email },
          { username: { equals: data.username, mode: "insensitive" } },
        ],
      },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === data.email) {
        return jsonError("An account with this email already exists", 409);
      }
      return jsonError("This username is already taken", 409);
    }

    const passwordHash = await hashPassword(data.password);

    const user = await prisma.user.create({
      data: {
        username: data.username,
        email: data.email,
        passwordHash,
        name: data.name || data.username,
        role: "STUDENT",
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        avatarUrl: true,
        xp: true,
        level: true,
        contestRating: true,
      },
    });

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
      ipAddress: ip,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
