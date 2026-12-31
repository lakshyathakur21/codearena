import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: NextRequest) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("codearena_oauth_state")?.value;
  cookieStore.delete("codearena_oauth_state");

  if (!clientId || !clientSecret || !code || !state || state !== savedState) {
    return NextResponse.redirect(`${appUrl}/login?error=oauth_failed`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${appUrl}/login?error=oauth_token`);
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${appUrl}/login?error=oauth_token`);
    }

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const info = (await infoRes.json()) as GoogleUserInfo;

    if (!info.sub || !info.email || !info.email_verified) {
      return NextResponse.redirect(`${appUrl}/login?error=oauth_email`);
    }

    const normalizedEmail = info.email.toLowerCase();
    const existingAccount = await prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "google",
          providerAccountId: info.sub,
        },
      },
      include: { user: { select: { id: true, isActive: true } } },
    });

    let userId: string;
    if (existingAccount) {
      if (!existingAccount.user.isActive) {
        return NextResponse.redirect(`${appUrl}/login?error=account_disabled`);
      }
      userId = existingAccount.user.id;
    } else {
      let user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, isActive: true },
      });

      if (!user) {
        const baseHandle = normalizedEmail
          .split("@")[0]
          .replace(/[^a-zA-Z0-9_]/g, "")
          .slice(0, 16) || "coder";
        let username = baseHandle;
        let suffix = 1;
        while (await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } } })) {
          username = `${baseHandle}${suffix++}`;
        }

        user = await prisma.user.create({
          data: {
            email: normalizedEmail,
            emailVerified: new Date(),
            username,
            name: info.name || username,
            avatarUrl: info.picture || null,
            role: "STUDENT",
          },
          select: { id: true, isActive: true },
        });
      }

      if (!user.isActive) {
        return NextResponse.redirect(`${appUrl}/login?error=account_disabled`);
      }

      await prisma.account.create({
        data: {
          userId: user.id,
          provider: "google",
          providerAccountId: info.sub,
          type: "oauth",
        },
      });
      userId = user.id;
    }

    await createSession(userId, {
      userAgent: request.headers.get("user-agent"),
      ipAddress: getClientIp(request),
    });

    return NextResponse.redirect(`${appUrl}/dashboard`);
  } catch (err) {
    console.error("[Google OAuth Error]", err);
    return NextResponse.redirect(`${appUrl}/login?error=oauth_failed`);
  }
}
