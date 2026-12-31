import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError } from "@/lib/security";

export async function GET() {
  try {
    const user = await requireApiUser();

    const [
      allTotalsByDifficulty,
      totalSubmissions,
      acceptedSubmissionsCount,
      distinctSolved,
      recentSubmissions,
      topics,
      recentContests,
      achievements,
    ] = await Promise.all([
      prisma.problem.groupBy({
        by: ["difficulty"],
        where: { status: "PUBLISHED" },
        _count: { _all: true },
      }),
      prisma.submission.count({ where: { userId: user.id } }),
      prisma.submission.count({ where: { userId: user.id, verdict: "ACCEPTED" } }),
      prisma.submission.findMany({
        where: { userId: user.id, verdict: "ACCEPTED" },
        distinct: ["problemId"],
        select: {
          problemId: true,
          problem: {
            select: {
              difficulty: true,
              topics: { select: { topic: { select: { slug: true, name: true } } } },
            },
          },
        },
      }),
      prisma.submission.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          language: true,
          verdict: true,
          executionTimeMs: true,
          createdAt: true,
          problem: { select: { number: true, slug: true, title: true, difficulty: true } },
        },
      }),
      prisma.topic.findMany({
        orderBy: [{ order: "asc" }, { name: "asc" }],
        select: {
          slug: true,
          name: true,
          _count: { select: { problems: { where: { problem: { status: "PUBLISHED" } } } } },
        },
      }),
      prisma.contestParticipant.findMany({
        where: { userId: user.id },
        orderBy: { registeredAt: "desc" },
        take: 5,
        include: {
          contest: { select: { id: true, slug: true, title: true, startTime: true, endTime: true } },
        },
      }),
      prisma.userAchievement.findMany({
        where: { userId: user.id },
        include: { achievement: true },
        orderBy: { unlockedAt: "desc" },
      }),
    ]);

    const solvedIds = distinctSolved.map((s) => s.problemId);
    const easySolved = distinctSolved.filter((s) => s.problem.difficulty === "EASY").length;
    const mediumSolved = distinctSolved.filter((s) => s.problem.difficulty === "MEDIUM").length;
    const hardSolved = distinctSolved.filter((s) => s.problem.difficulty === "HARD").length;

    const totalMap = Object.fromEntries(
      allTotalsByDifficulty.map((r) => [r.difficulty, r._count._all])
    );

    const solvedByTopic = new Map<string, number>();
    for (const s of distinctSolved) {
      for (const pt of s.problem.topics) {
        solvedByTopic.set(pt.topic.slug, (solvedByTopic.get(pt.topic.slug) ?? 0) + 1);
      }
    }

    const topicPerformance = topics
      .filter((t) => t._count.problems > 0)
      .map((t) => ({
        slug: t.slug,
        name: t.name,
        solved: solvedByTopic.get(t.slug) ?? 0,
        total: t._count.problems,
        accuracy:
          t._count.problems > 0
            ? Math.round(((solvedByTopic.get(t.slug) ?? 0) / t._count.problems) * 100)
            : 0,
      }))
      .sort((a, b) => b.solved - a.solved || b.total - a.total);

    const recommendedProblems = await prisma.problem.findMany({
      where: {
        status: "PUBLISHED",
        id: { notIn: solvedIds },
      },
      orderBy: [{ difficulty: "asc" }, { number: "asc" }],
      take: 4,
      select: {
        id: true,
        number: true,
        slug: true,
        title: true,
        difficulty: true,
        topics: { select: { topic: { select: { slug: true, name: true } } } },
      },
    });

    return NextResponse.json({
      stats: {
        totalSolved: distinctSolved.length,
        totalProblems: (totalMap.EASY ?? 0) + (totalMap.MEDIUM ?? 0) + (totalMap.HARD ?? 0),
        easySolved,
        easyTotal: totalMap.EASY ?? 0,
        mediumSolved,
        mediumTotal: totalMap.MEDIUM ?? 0,
        hardSolved,
        hardTotal: totalMap.HARD ?? 0,
        totalSubmissions,
        acceptedSubmissions: acceptedSubmissionsCount,
        acceptanceRate:
          totalSubmissions > 0
            ? Math.round((acceptedSubmissionsCount / totalSubmissions) * 1000) / 10
            : 0,
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
        xp: user.xp,
        level: user.level,
        contestRating: user.contestRating,
      },
      recentSubmissions,
      topicPerformance,
      recommendedProblems: recommendedProblems.map((p) => ({
        ...p,
        topics: p.topics.map((t) => t.topic),
      })),
      recentContests,
      achievements: achievements.map((ua) => ({
        ...ua.achievement,
        unlockedAt: ua.unlockedAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
