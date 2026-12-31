import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/security";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();

    const problem = await prisma.problem.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        topics: { select: { topic: { select: { id: true, slug: true, name: true } } } },
        // SECURITY: Only select SAMPLE test cases for client responses.
        testCases: {
          where: { type: "SAMPLE" },
          orderBy: { order: "asc" },
          select: {
            id: true,
            input: true,
            expectedOutput: true,
            explanation: true,
            order: true,
          },
        },
        _count: {
          select: {
            testCases: true,
          },
        },
      },
    });

    if (!problem || (problem.status !== "PUBLISHED" && user?.role !== "ADMIN")) {
      return jsonError("Problem not found", 404);
    }

    const [totalSubs, acceptedSubs, hasSolved] = await Promise.all([
      prisma.submission.count({ where: { problemId: problem.id } }),
      prisma.submission.count({ where: { problemId: problem.id, verdict: "ACCEPTED" } }),
      user
        ? prisma.submission.findFirst({
            where: { userId: user.id, problemId: problem.id, verdict: "ACCEPTED" },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const canViewEditorial =
      user?.role === "ADMIN" ||
      problem.editorialAccess === "PUBLIC" ||
      (problem.editorialAccess === "AFTER_SOLVE" && Boolean(hasSolved));

    return NextResponse.json({
      problem: {
        id: problem.id,
        number: problem.number,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty,
        description: problem.description,
        inputFormat: problem.inputFormat,
        outputFormat: problem.outputFormat,
        constraints: problem.constraints,
        hints: problem.hints,
        starterCode: problem.starterCode,
        companyTags: problem.companyTags,
        timeLimitMs: problem.timeLimitMs,
        memoryLimitKb: problem.memoryLimitKb,
        editorialAccess: problem.editorialAccess,
        editorial: canViewEditorial ? problem.editorial : null,
        canViewEditorial,
        topics: problem.topics.map((t) => t.topic),
        sampleTestCases: problem.testCases,
        totalTestCaseCount: problem._count.testCases,
        totalSubmissions: totalSubs,
        acceptedSubmissions: acceptedSubs,
        acceptanceRate: totalSubs > 0 ? Math.round((acceptedSubs / totalSubs) * 1000) / 10 : 0,
        isSolved: Boolean(hasSolved),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
