import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { runCodeSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";
import { evaluateSampleRun } from "@/services/evaluator";
import { getCodeExecutor } from "@/services/execution";
import { getContestPhase } from "@/services/scoring";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const user = await requireApiUser();
    const limit = checkRateLimit(`run:${user.id}`, 20, 60_000);
    if (!limit.allowed) {
      return jsonError("Rate limit exceeded. Please wait a moment before running code again.", 429);
    }

    const executor = getCodeExecutor();
    if (!executor.isConfigured()) {
      return jsonError(
        `Code execution service (${executor.name}) is not configured. Configure Judge0 API credentials or the isolated Docker executor service in .env.`,
        503
      );
    }

    const body = await request.json();
    const data = runCodeSchema.parse(body);

    const problem = await prisma.problem.findUnique({
      where: { id: data.problemId },
      include: {
        testCases: {
          where: { type: "SAMPLE" },
          orderBy: { order: "asc" },
        },
      },
    });

    if (!problem || (problem.status !== "PUBLISHED" && user.role !== "ADMIN")) {
      return jsonError("Problem not found", 404);
    }

    if (data.contestId) {
      const contest = await prisma.contest.findUnique({
        where: { id: data.contestId },
        select: { startTime: true, endTime: true },
      });
      if (!contest) return jsonError("Contest not found", 404);
      if (getContestPhase(contest.startTime, contest.endTime) === "UPCOMING" && user.role !== "ADMIN") {
        return jsonError("This contest has not started yet", 403);
      }
    }

    if (data.customInput === undefined && problem.testCases.length === 0) {
      return jsonError("No sample test cases configured for this problem", 400);
    }

    const evaluation = await evaluateSampleRun({
      language: data.language,
      sourceCode: data.sourceCode,
      timeLimitMs: problem.timeLimitMs,
      memoryLimitKb: problem.memoryLimitKb,
      testCases: problem.testCases,
      customInput: data.customInput,
    });

    return NextResponse.json({
      mode: data.customInput !== undefined ? "custom" : "sample",
      ...evaluation,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
