import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { updateProfileSchema } from "@/lib/validators";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    const user = await requireApiUser();
    const body = await request.json();
    const data = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: data.name === "" ? null : data.name ?? undefined,
        bio: data.bio === "" ? null : data.bio ?? undefined,
        githubUrl: data.githubUrl === "" ? null : data.githubUrl ?? undefined,
        avatarUrl: data.avatarUrl === "" ? null : data.avatarUrl ?? undefined,
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        bio: true,
        githubUrl: true,
        avatarUrl: true,
        role: true,
        xp: true,
        level: true,
        contestRating: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
