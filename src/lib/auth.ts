import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { HttpError } from "@/lib/security";
import type { Role } from "@prisma/client";

const BCRYPT_ROUNDS = 12;

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  name: string | null;
  role: Role;
  avatarUrl: string | null;
  bio: string | null;
  githubUrl: string | null;
  xp: number;
  level: number;
  contestRating: number;
  currentStreak: number;
  longestStreak: number;
  isDemo: boolean;
}

const SESSION_USER_SELECT = {
  id: true,
  username: true,
  email: true,
  name: true,
  role: true,
  avatarUrl: true,
  bio: true,
  githubUrl: true,
  xp: true,
  level: true,
  contestRating: true,
  currentStreak: true,
  longestStreak: true,
  isDemo: true,
  isActive: true,
} as const;

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const ttlDays = Math.max(1, Math.min(Number(process.env.SESSION_TTL_DAYS) || 14, 90));
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return { expiresAt };
}

export async function destroySession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return null;

    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: { select: SESSION_USER_SELECT } },
    });

    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      return null;
    }

    const { isActive: _, ...safeUser } = session.user;
    return safeUser;
  } catch {
    return null;
  }
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new HttpError("Authentication required", 401);
  }
  return user;
}

export async function requireApiAdmin(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (user.role !== "ADMIN") {
    throw new HttpError("Administrator access required", 403);
  }
  return user;
}

export async function requirePageUser(redirectPath = "/login"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(redirectPath);
  }
  return user;
}

export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect("/dashboard");
  }
  return user;
}
