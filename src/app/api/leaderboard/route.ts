import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/security";
import { computeLeaderboardRankings } from "@/services/scoring";

export async function GET(request: NextRequest) {
  try {
    const period = (request.nextUrl.searchParams.get("period") || "global").toLowerCase();
    const now = Date.now();
    let sinceDate: Date | undefined;

    if (period === "weekly") {
      sinceDate = new Date(now - 7 * 24 * 60 * 60 * 1000);
    } else if (period === "monthly") {
      sinceDate = new Date(now - 30 * 24 * 60 * 60 * 1000);
    }

    const [users, acceptedSubs] = await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          username: true,
          name: true,
          avatarUrl: true,
          contestRating: true,
          xp: true,
          level: true,
          isDemo: true,
          createdAt: true,
        },
      }),
      prisma.submission.findMany({
        where: {
          verdict: "ACCEPTED",
          ...(sinceDate ? { createdAt: { gte: sinceDate } } : {}),
        },
        select: {
          userId: true,
          problemId: true,
          problem: { select: { difficulty: true } },
        },
        distinct: ["userId", "problemId"],
      }),
    ]);

    const solvedByUser = new Map<string, ("EASY" | "MEDIUM" | "HARD")[]>();
    for (const s of acceptedSubs) {
      const list = solvedByUser.get(s.userId) ?? [];
      list.push(s.problem.difficulty);
      solvedByUser.set(s.userId, list);
    }

    const rankings = computeLeaderboardRankings(
      users.map((u) => ({
        userId: u.id,
        username: u.username,
        name: u.name,
        avatarUrl: u.avatarUrl,
        contestRating: u.contestRating,
        xp: u.xp,
        level: u.level,
        isDemo: u.isDemo,
        createdAt: u.createdAt,
        solvedDifficulties: solvedByUser.get(u.id) ?? [],
      }))
    );

    return NextResponse.json({
      period,
      rankings: rankings.slice(0, 100),
      algorithm: {
        formula: "score = (easy * 10) + (medium * 25) + (hard * 50) + max(0, contestRating - 1200) * 0.5",
        notes: [
          "Each distinct accepted problem counts once; duplicate accepted submissions never award extra points.",
          "Tie-breakers: total distinct problems solved, contest rating, then account registration date.",
        ],
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
