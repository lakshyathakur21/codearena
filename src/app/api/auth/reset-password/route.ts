import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, hashToken } from "@/lib/auth";
import { resetPasswordSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Too many attempts. Please try again later.", 429);
    }

    const body = await request.json();
    const { token, password } = resetPasswordSchema.parse(body);
    const tokenHash = hashToken(token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return jsonError("This password reset link is invalid or has expired.", 400);
    }

    const passwordHash = await hashPassword(password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      // Revoke existing sessions after password reset
      prisma.session.deleteMany({
        where: { userId: record.userId },
      }),
    ]);

    return NextResponse.json({
      message: "Your password has been updated. Please sign in with your new password.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
