import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, jsonError } from "@/lib/security";
import { normalizeDateUtc } from "@/services/scoring";

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const user = await prisma.user.findFirst({
      where: { username: { equals: username, mode: "insensitive" }, isActive: true },
      select: {
        id: true,
        username: true,
        name: true,
        avatarUrl: true,
        bio: true,
        githubUrl: true,
        xp: true,
        level: true,
        contestRating: true,
        currentStreak: true,
        longestStreak: true,
        isDemo: true,
        createdAt: true,
      },
    });

    if (!user) {
      return jsonError("User not found", 404);
    }

    const end = normalizeDateUtc(new Date());
    const start = new Date(end.getTime() - 180 * 24 * 60 * 60 * 1000);

    const [solved, recentSubmissions, achievements, activities, contestCount] =
      await Promise.all([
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
          take: 10,
          select: {
            id: true,
            language: true,
            verdict: true,
            executionTimeMs: true,
            createdAt: true,
            problem: { select: { number: true, slug: true, title: true, difficulty: true } },
          },
        }),
        prisma.userAchievement.findMany({
          where: { userId: user.id },
          include: { achievement: true },
          orderBy: { unlockedAt: "desc" },
        }),
        prisma.userActivity.findMany({
          where: { userId: user.id, date: { gte: start, lte: end } },
          orderBy: { date: "asc" },
        }),
        prisma.contestParticipant.count({ where: { userId: user.id } }),
      ]);

    const topicCounts = new Map<string, { slug: string; name: string; count: number }>();
    for (const s of solved) {
      for (const pt of s.problem.topics) {
        const prev = topicCounts.get(pt.topic.slug);
        topicCounts.set(pt.topic.slug, {
          slug: pt.topic.slug,
          name: pt.topic.name,
          count: (prev?.count ?? 0) + 1,
        });
      }
    }

    return NextResponse.json({
      profile: {
        ...user,
        totalSolved: solved.length,
        easySolved: solved.filter((s) => s.problem.difficulty === "EASY").length,
        mediumSolved: solved.filter((s) => s.problem.difficulty === "MEDIUM").length,
        hardSolved: solved.filter((s) => s.problem.difficulty === "HARD").length,
        contestCount,
        topicStrengths: Array.from(topicCounts.values()).sort((a, b) => b.count - a.count),
        achievements: achievements.map((ua) => ({
          ...ua.achievement,
          unlockedAt: ua.unlockedAt,
        })),
        activities: activities.map((a) => ({
          date: a.date.toISOString().slice(0, 10),
          submissionsCount: a.submissionsCount,
          acceptedCount: a.acceptedCount,
        })),
        recentSubmissions,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
