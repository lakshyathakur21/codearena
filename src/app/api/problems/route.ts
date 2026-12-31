import { NextResponse, type NextRequest } from "next/server";
import type { Difficulty, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const sp = request.nextUrl.searchParams;

    const search = (sp.get("search") || "").trim();
    const difficulty = sp.get("difficulty") as Difficulty | null;
    const topicSlug = (sp.get("topic") || "").trim();
    const statusFilter = (sp.get("status") || "ALL").toUpperCase(); // ALL | SOLVED | ATTEMPTED | UNSOLVED
    const minAcc = sp.get("minAcceptance") ? Number(sp.get("minAcceptance")) : null;
    const maxAcc = sp.get("maxAcceptance") ? Number(sp.get("maxAcceptance")) : null;
    const sort = sp.get("sort") || "number_asc";
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(sp.get("pageSize")) || 15));

    const where: Prisma.ProblemWhereInput = {
      status: "PUBLISHED",
    };

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
        {
          topics: {
            some: { topic: { name: { contains: search, mode: "insensitive" } } },
          },
        },
      ];
    }

    if (difficulty && ["EASY", "MEDIUM", "HARD"].includes(difficulty)) {
      where.difficulty = difficulty;
    }

    if (topicSlug) {
      where.topics = {
        some: { topic: { slug: topicSlug } },
      };
    }

    const problems = await prisma.problem.findMany({
      where,
      select: {
        id: true,
        number: true,
        slug: true,
        title: true,
        difficulty: true,
        companyTags: true,
        isFeatured: true,
        topics: {
          select: {
            topic: { select: { id: true, slug: true, name: true } },
          },
        },
      },
      orderBy: { number: "asc" },
    });

    const problemIds = problems.map((p) => p.id);

    const [totalSubs, acceptedSubs, userSubs] = await Promise.all([
      prisma.submission.groupBy({
        by: ["problemId"],
        where: { problemId: { in: problemIds } },
        _count: { _all: true },
      }),
      prisma.submission.groupBy({
        by: ["problemId"],
        where: { problemId: { in: problemIds }, verdict: "ACCEPTED" },
        _count: { _all: true },
      }),
      user
        ? prisma.submission.findMany({
            where: { userId: user.id, problemId: { in: problemIds } },
            select: { problemId: true, verdict: true },
          })
        : Promise.resolve([]),
    ]);

    const totalMap = new Map(totalSubs.map((r) => [r.problemId, r._count._all]));
    const accMap = new Map(acceptedSubs.map((r) => [r.problemId, r._count._all]));

    const userStatusMap = new Map<string, "SOLVED" | "ATTEMPTED">();
    for (const s of userSubs) {
      if (s.verdict === "ACCEPTED") {
        userStatusMap.set(s.problemId, "SOLVED");
      } else if (!userStatusMap.has(s.problemId)) {
        userStatusMap.set(s.problemId, "ATTEMPTED");
      }
    }

    let enriched = problems.map((p) => {
      const total = totalMap.get(p.id) ?? 0;
      const accepted = accMap.get(p.id) ?? 0;
      const acceptanceRate = total > 0 ? Math.round((accepted / total) * 1000) / 10 : 0;
      return {
        id: p.id,
        number: p.number,
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        topics: p.topics.map((t) => t.topic),
        companyTags: p.companyTags,
        isFeatured: p.isFeatured,
        totalSubmissions: total,
        acceptedSubmissions: accepted,
        acceptanceRate,
        userStatus: userStatusMap.get(p.id) ?? "UNSOLVED",
      };
    });

    if (statusFilter === "SOLVED") {
      enriched = enriched.filter((p) => p.userStatus === "SOLVED");
    } else if (statusFilter === "ATTEMPTED") {
      enriched = enriched.filter((p) => p.userStatus === "ATTEMPTED");
    } else if (statusFilter === "UNSOLVED") {
      enriched = enriched.filter((p) => p.userStatus === "UNSOLVED");
    }

    if (minAcc !== null && Number.isFinite(minAcc)) {
      enriched = enriched.filter((p) => p.acceptanceRate >= minAcc);
    }
    if (maxAcc !== null && Number.isFinite(maxAcc)) {
      enriched = enriched.filter((p) => p.acceptanceRate <= maxAcc);
    }

    const diffRank = { EASY: 1, MEDIUM: 2, HARD: 3 };
    enriched.sort((a, b) => {
      switch (sort) {
        case "number_desc":
          return b.number - a.number;
        case "title_asc":
          return a.title.localeCompare(b.title);
        case "difficulty_asc":
          return diffRank[a.difficulty] - diffRank[b.difficulty];
        case "difficulty_desc":
          return diffRank[b.difficulty] - diffRank[a.difficulty];
        case "acceptance_desc":
          return b.acceptanceRate - a.acceptanceRate;
        case "acceptance_asc":
          return a.acceptanceRate - b.acceptanceRate;
        default:
          return a.number - b.number;
      }
    });

    const totalCount = enriched.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(page, totalPages);
    const items = enriched.slice((safePage - 1) * pageSize, safePage * pageSize);

    return NextResponse.json({
      problems: items,
      pagination: {
        page: safePage,
        pageSize,
        totalCount,
        totalPages,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
