import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { handleApiError } from "@/lib/security";

export async function GET() {
  try {
    await requireApiAdmin();

    const [
      userCount,
      problemCount,
      submissionCount,
      acceptedCount,
      contestCount,
      openReportsCount,
      users,
      problems,
      contests,
      reports,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.problem.count(),
      prisma.submission.count(),
      prisma.submission.count({ where: { verdict: "ACCEPTED" } }),
      prisma.contest.count(),
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          username: true,
          email: true,
          name: true,
          role: true,
          xp: true,
          level: true,
          contestRating: true,
          isActive: true,
          isDemo: true,
          createdAt: true,
          _count: { select: { submissions: true } },
        },
      }),
      prisma.problem.findMany({
        orderBy: { number: "asc" },
        select: {
          id: true,
          number: true,
          slug: true,
          title: true,
          difficulty: true,
          status: true,
          isFeatured: true,
          _count: { select: { testCases: true, submissions: true } },
        },
      }),
      prisma.contest.findMany({
        orderBy: { startTime: "desc" },
        select: {
          id: true,
          slug: true,
          title: true,
          startTime: true,
          endTime: true,
          isPublished: true,
          _count: { select: { problems: true, participants: true } },
        },
      }),
      prisma.report.findMany({
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 50,
        include: {
          reporter: { select: { username: true } },
          discussion: { select: { id: true, title: true, isHidden: true } },
          comment: { select: { id: true, content: true, isHidden: true } },
        },
      }),
    ]);

    return NextResponse.json({
      analytics: {
        userCount,
        problemCount,
        submissionCount,
        acceptedCount,
        acceptanceRate:
          submissionCount > 0 ? Math.round((acceptedCount / submissionCount) * 1000) / 10 : 0,
        contestCount,
        openReportsCount,
      },
      users,
      problems,
      contests,
      reports,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
