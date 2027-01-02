import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireApiUser } from "@/lib/auth";
import { discussionInputSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const sp = request.nextUrl.searchParams;
    const search = (sp.get("search") || "").trim();
    const tag = (sp.get("tag") || "").trim();
    const problemId = (sp.get("problemId") || "").trim();
    const bookmarkedOnly = sp.get("bookmarked") === "true";

    const andConditions: Prisma.DiscussionWhereInput[] = [{ isHidden: false }];

    if (search) {
      andConditions.push({
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { content: { contains: search, mode: "insensitive" } },
        ],
      });
    }
    if (tag) {
      andConditions.push({ tags: { has: tag.toLowerCase() } });
    }
    if (problemId) {
      andConditions.push({
        OR: [{ problemId }, { problem: { slug: problemId } }],
      });
    }
    if (bookmarkedOnly) {
      if (!user) {
        return NextResponse.json({ discussions: [] });
      }
      andConditions.push({ bookmarks: { some: { userId: user.id } } });
    }

    const discussions = await prisma.discussion.findMany({
      where: { AND: andConditions },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: {
        author: { select: { username: true, name: true, avatarUrl: true, role: true } },
        problem: { select: { number: true, slug: true, title: true } },
        _count: {
          select: {
            comments: { where: { isHidden: false } },
            likes: true,
            bookmarks: true,
          },
        },
        ...(user
          ? {
              likes: { where: { userId: user.id }, select: { id: true } },
              bookmarks: { where: { userId: user.id }, select: { id: true } },
            }
          : {}),
      },
    });

    return NextResponse.json({
      discussions: discussions.map((d) => ({
        id: d.id,
        title: d.title,
        content: d.content.slice(0, 260),
        tags: d.tags,
        isPinned: d.isPinned,
        isLocked: d.isLocked,
        viewCount: d.viewCount,
        createdAt: d.createdAt,
        author: d.author,
        problem: d.problem,
        commentCount: d._count.comments,
        likeCount: d._count.likes,
        bookmarkCount: d._count.bookmarks,
        likedByMe: user ? (d.likes?.length ?? 0) > 0 : false,
        bookmarkedByMe: user ? (d.bookmarks?.length ?? 0) > 0 : false,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const user = await requireApiUser();
    const limit = checkRateLimit(`discuss:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("You are posting too frequently. Please wait before creating another post.", 429);
    }

    const body = await request.json();
    const data = discussionInputSchema.parse(body);

    const discussion = await prisma.discussion.create({
      data: {
        authorId: user.id,
        problemId: data.problemId || null,
        title: data.title,
        content: data.content,
        tags: data.tags.map((t) => t.toLowerCase()),
      },
      include: {
        author: { select: { username: true, name: true, avatarUrl: true, role: true } },
      },
    });

    return NextResponse.json({ discussion }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
