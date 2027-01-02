import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireApiUser } from "@/lib/auth";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();

    const discussion = await prisma.discussion.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, username: true, name: true, avatarUrl: true, role: true } },
        problem: { select: { id: true, number: true, slug: true, title: true } },
        _count: { select: { likes: true, bookmarks: true } },
        ...(user
          ? {
              likes: { where: { userId: user.id }, select: { id: true } },
              bookmarks: { where: { userId: user.id }, select: { id: true } },
            }
          : {}),
        comments: {
          where: { isHidden: false },
          orderBy: { createdAt: "asc" },
          include: {
            author: { select: { id: true, username: true, name: true, avatarUrl: true, role: true } },
            _count: { select: { likes: true } },
          },
        },
      },
    });

    if (!discussion || (discussion.isHidden && user?.role !== "ADMIN")) {
      return jsonError("Discussion not found", 404);
    }

    if (!discussion.isHidden) {
      await prisma.discussion.update({
        where: { id: discussion.id },
        data: { viewCount: { increment: 1 } },
      });
    }

    return NextResponse.json({
      discussion: {
        ...discussion,
        likeCount: discussion._count.likes,
        bookmarkCount: discussion._count.bookmarks,
        likedByMe: user ? (discussion.likes?.length ?? 0) > 0 : false,
        bookmarkedByMe: user ? (discussion.bookmarks?.length ?? 0) > 0 : false,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    const user = await requireApiUser();
    const { id } = await context.params;

    const existing = await prisma.discussion.findUnique({ where: { id } });
    if (!existing) return jsonError("Discussion not found", 404);
    if (existing.authorId !== user.id && user.role !== "ADMIN") {
      return jsonError("Forbidden", 403);
    }

    await prisma.discussion.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
