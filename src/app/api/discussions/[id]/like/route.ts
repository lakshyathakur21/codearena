import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    const user = await requireApiUser();
    const { id } = await context.params;

    const discussion = await prisma.discussion.findUnique({
      where: { id },
      select: { id: true, isHidden: true },
    });
    if (!discussion || discussion.isHidden) {
      return jsonError("Discussion not found", 404);
    }

    const existing = await prisma.like.findUnique({
      where: { userId_discussionId: { userId: user.id, discussionId: id } },
    });

    let liked = false;
    if (existing) {
      await prisma.like.delete({ where: { id: existing.id } });
    } else {
      await prisma.like.create({ data: { userId: user.id, discussionId: id } });
      liked = true;
    }

    const count = await prisma.like.count({ where: { discussionId: id } });
    return NextResponse.json({ liked, likeCount: count });
  } catch (error) {
    return handleApiError(error);
  }
}
