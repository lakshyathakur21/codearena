import { NextResponse, type NextRequest } from "next/server";
import type { Prisma, ProgrammingLanguage, Verdict } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError } from "@/lib/security";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const sp = request.nextUrl.searchParams;

    const problemId = sp.get("problemId") || undefined;
    const language = sp.get("language") as ProgrammingLanguage | null;
    const verdict = sp.get("verdict") as Verdict | null;
    const page = Math.max(1, Number(sp.get("page")) || 1);
    const pageSize = Math.min(50, Math.max(5, Number(sp.get("pageSize")) || 20));

    const where: Prisma.SubmissionWhereInput = {
      userId: user.id,
    };

    if (problemId) {
      where.OR = [{ problemId }, { problem: { slug: problemId } }];
    }
    if (language && ["C", "CPP", "JAVA", "PYTHON", "JAVASCRIPT"].includes(language)) {
      where.language = language;
    }
    if (
      verdict &&
      [
        "PENDING",
        "ACCEPTED",
        "WRONG_ANSWER",
        "COMPILATION_ERROR",
        "RUNTIME_ERROR",
        "TIME_LIMIT_EXCEEDED",
        "MEMORY_LIMIT_EXCEEDED",
        "INTERNAL_ERROR",
      ].includes(verdict)
    ) {
      where.verdict = verdict;
    }

    const [totalCount, submissions] = await Promise.all([
      prisma.submission.count({ where }),
      prisma.submission.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          language: true,
          verdict: true,
          passedCount: true,
          totalCount: true,
          executionTimeMs: true,
          memoryUsageKb: true,
          isFirstAccepted: true,
          createdAt: true,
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
      }),
    ]);

    return NextResponse.json({
      submissions,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
