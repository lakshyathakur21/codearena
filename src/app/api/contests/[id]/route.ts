import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/security";
import { getContestPhase } from "@/services/scoring";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();

    const contest = await prisma.contest.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        problems: {
          orderBy: { order: "asc" },
          include: {
            problem: {
              select: {
                id: true,
                number: true,
                slug: true,
                title: true,
                difficulty: true,
              },
            },
          },
        },
        participants: {
          orderBy: [{ score: "desc" }, { penaltyMinutes: "asc" }, { finishTime: "asc" }],
          include: {
            user: {
              select: { id: true, username: true, name: true, avatarUrl: true, contestRating: true, isDemo: true },
            },
          },
        },
      },
    });

    if (!contest || (!contest.isPublished && user?.role !== "ADMIN")) {
      return jsonError("Contest not found", 404);
    }

    const phase = getContestPhase(contest.startTime, contest.endTime);
    const canViewProblems = phase !== "UPCOMING" || user?.role === "ADMIN";
    const isRegistered = user ? contest.participants.some((p) => p.userId === user.id) : false;

    const solvedProblemIds =
      user && canViewProblems
        ? new Set(
            (
              await prisma.submission.findMany({
                where: {
                  contestId: contest.id,
                  userId: user.id,
                  verdict: "ACCEPTED",
                },
                select: { problemId: true },
                distinct: ["problemId"],
              })
            ).map((s) => s.problemId)
          )
        : new Set<string>();

    return NextResponse.json({
      contest: {
        id: contest.id,
        slug: contest.slug,
        title: contest.title,
        description: contest.description,
        rules: contest.rules,
        startTime: contest.startTime,
        endTime: contest.endTime,
        isDemo: contest.isDemo,
        phase,
        isRegistered,
        canViewProblems,
        // SECURITY: Hide contest problem list and slugs before startTime
        problems: canViewProblems
          ? contest.problems.map((cp) => ({
              label: cp.label,
              points: cp.points,
              problem: cp.problem,
              solved: solvedProblemIds.has(cp.problemId),
            }))
          : [],
        leaderboard: contest.participants.map((p, idx) => ({
          rank: idx + 1,
          userId: p.userId,
          username: p.user.username,
          name: p.user.name,
          avatarUrl: p.user.avatarUrl,
          contestRating: p.user.contestRating,
          isDemo: p.user.isDemo,
          score: p.score,
          solvedCount: p.solvedCount,
          penaltyMinutes: p.penaltyMinutes,
          finishTime: p.finishTime,
        })),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
