import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { commentInputSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rate-limit";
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
    const limit = checkRateLimit(`comment:${user.id}`, 30, 15 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Comment rate limit exceeded. Please wait before posting again.", 429);
    }

    const { id } = await context.params;
    const discussion = await prisma.discussion.findUnique({
      where: { id },
      select: { id: true, isLocked: true, isHidden: true },
    });
    if (!discussion || discussion.isHidden) {
      return jsonError("Discussion not found", 404);
    }
    if (discussion.isLocked && user.role !== "ADMIN") {
      return jsonError("This discussion is locked", 403);
    }

    const body = await request.json();
    const data = commentInputSchema.parse(body);

    const comment = await prisma.comment.create({
      data: {
        discussionId: id,
        authorId: user.id,
        parentId: data.parentId || null,
        content: data.content,
      },
      include: {
        author: { select: { id: true, username: true, name: true, avatarUrl: true, role: true } },
        _count: { select: { likes: true } },
      },
    });

    return NextResponse.json({ comment }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
