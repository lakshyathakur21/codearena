import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { submitCodeSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";
import { evaluateFullSubmission } from "@/services/evaluator";
import { getCodeExecutor } from "@/services/execution";
import {
  calculateLevel,
  calculateProblemXp,
  computeContestParticipantScore,
  computeUpdatedStreak,
  getContestPhase,
  normalizeDateUtc,
} from "@/services/scoring";
import { evaluateUserAchievements } from "@/services/achievements";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const user = await requireApiUser();
    const limit = checkRateLimit(`submit:${user.id}`, 10, 60_000);
    if (!limit.allowed) {
      return jsonError("Submission rate limit exceeded. Please wait before submitting again.", 429);
    }

    const executor = getCodeExecutor();
    if (!executor.isConfigured()) {
      return jsonError(
        `Code execution service (${executor.name}) is not configured. Configure Judge0 API credentials or the isolated Docker executor service in .env.`,
        503
      );
    }

    const body = await request.json();
    const data = submitCodeSchema.parse(body);

    const problem = await prisma.problem.findUnique({
      where: { id: data.problemId },
      include: {
        // Server-side only: fetch ALL test cases including hidden/edge/large
        testCases: {
          orderBy: [{ type: "asc" }, { order: "asc" }],
        },
      },
    });

    if (!problem || (problem.status !== "PUBLISHED" && user.role !== "ADMIN")) {
      return jsonError("Problem not found", 404);
    }

    if (problem.testCases.length === 0) {
      return jsonError("No test cases are configured for this problem yet", 400);
    }

    let validContestId: string | null = null;
    if (data.contestId) {
      const contest = await prisma.contest.findUnique({
        where: { id: data.contestId },
        include: { problems: true },
      });
      if (!contest) return jsonError("Contest not found", 404);
      const phase = getContestPhase(contest.startTime, contest.endTime);
      if (phase === "UPCOMING" && user.role !== "ADMIN") {
        return jsonError("This contest has not started yet", 403);
      }
      if (!contest.problems.some((cp) => cp.problemId === problem.id)) {
        return jsonError("Problem does not belong to this contest", 400);
      }
      if (phase === "ACTIVE") {
        const participant = await prisma.contestParticipant.findUnique({
          where: { contestId_userId: { contestId: contest.id, userId: user.id } },
        });
        if (!participant) {
          return jsonError("Please register for the contest before submitting", 403);
        }
        validContestId = contest.id;
      }
    }

    const evaluation = await evaluateFullSubmission({
      language: data.language,
      sourceCode: data.sourceCode,
      timeLimitMs: problem.timeLimitMs,
      memoryLimitKb: problem.memoryLimitKb,
      testCases: problem.testCases,
    });

    const previouslyAccepted = await prisma.submission.findFirst({
      where: { userId: user.id, problemId: problem.id, verdict: "ACCEPTED" },
      select: { id: true },
    });

    const isFirstAccepted = evaluation.verdict === "ACCEPTED" && !previouslyAccepted;
    const now = new Date();
    const todayUtc = normalizeDateUtc(now);

    const submission = await prisma.submission.create({
      data: {
        userId: user.id,
        problemId: problem.id,
        contestId: validContestId,
        language: data.language,
        sourceCode: data.sourceCode,
        verdict: evaluation.verdict,
        passedCount: evaluation.passedCount,
        totalCount: evaluation.totalCount,
        executionTimeMs: evaluation.maxTimeMs,
        memoryUsageKb: evaluation.maxMemoryKb,
        errorMessage: evaluation.errorMessage,
        isFirstAccepted,
      },
      select: {
        id: true,
        verdict: true,
        language: true,
        passedCount: true,
        totalCount: true,
        executionTimeMs: true,
        memoryUsageKb: true,
        errorMessage: true,
        isFirstAccepted: true,
        createdAt: true,
      },
    });

    // Update daily activity heatmap record
    await prisma.userActivity.upsert({
      where: { userId_date: { userId: user.id, date: todayUtc } },
      update: {
        submissionsCount: { increment: 1 },
        acceptedCount: evaluation.verdict === "ACCEPTED" ? { increment: 1 } : undefined,
      },
      create: {
        userId: user.id,
        date: todayUtc,
        submissionsCount: 1,
        acceptedCount: evaluation.verdict === "ACCEPTED" ? 1 : 0,
      },
    });

    let newlyUnlocked: Awaited<ReturnType<typeof evaluateUserAchievements>> = [];

    if (evaluation.verdict === "ACCEPTED") {
      const currentUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { xp: true, currentStreak: true, longestStreak: true, lastActiveDate: true },
      });

      if (currentUser) {
        const streak = computeUpdatedStreak(
          currentUser.currentStreak,
          currentUser.longestStreak,
          currentUser.lastActiveDate,
          now
        );
        const xpGain = isFirstAccepted ? calculateProblemXp(problem.difficulty) : 0;
        const newXp = currentUser.xp + xpGain;

        await prisma.user.update({
          where: { id: user.id },
          data: {
            xp: newXp,
            level: calculateLevel(newXp),
            currentStreak: streak.currentStreak,
            longestStreak: streak.longestStreak,
            lastActiveDate: streak.lastActiveDate,
          },
        });
      }

      newlyUnlocked = await evaluateUserAchievements(user.id);
    }

    // Recompute contest participant standings when submitted inside an active contest
    if (validContestId) {
      const [contest, contestSubs] = await Promise.all([
        prisma.contest.findUnique({
          where: { id: validContestId },
          include: { problems: true },
        }),
        prisma.submission.findMany({
          where: { contestId: validContestId, userId: user.id },
          select: { problemId: true, verdict: true, createdAt: true },
        }),
      ]);

      if (contest) {
        const pointsMap = new Map(contest.problems.map((p) => [p.problemId, p.points]));
        const standing = computeContestParticipantScore(
          contest.startTime,
          pointsMap,
          contestSubs
        );

        await prisma.contestParticipant.update({
          where: { contestId_userId: { contestId: validContestId, userId: user.id } },
          data: {
            score: standing.score,
            solvedCount: standing.solvedCount,
            penaltyMinutes: standing.penaltyMinutes,
            finishTime: standing.finishTime,
          },
        });
      }
    }

    return NextResponse.json({
      submission,
      caseSummaries: evaluation.caseSummaries,
      samplePreview: evaluation.samplePreview,
      newlyUnlockedAchievements: newlyUnlocked,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
