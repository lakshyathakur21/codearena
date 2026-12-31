import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, hashToken } from "@/lib/auth";
import { forgotPasswordSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const ip = getClientIp(request);
    const limit = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Too many reset requests. Please try again later.", 429);
    }

    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, isActive: true },
    });

    if (user && user.isActive) {
      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Invalidate any prior unused tokens for this user
      await prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      await prisma.passwordResetToken.create({
        data: {
          tokenHash,
          userId: user.id,
          expiresAt,
        },
      });

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      // When SMTP is not configured in development, log the link on the server console only.
      if (process.env.NODE_ENV !== "production" || !process.env.SMTP_HOST) {
        console.info(`[Password Reset] Reset link for ${user.email}: ${resetUrl}`);
      }
    }

    // Always return the same generic message to prevent email enumeration
    return NextResponse.json({
      message:
        "If an account matches that email address, password reset instructions have been prepared.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
