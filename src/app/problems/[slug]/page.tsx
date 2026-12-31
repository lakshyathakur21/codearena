import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ProblemWorkspace } from "@/components/problem-workspace";
import { getContestPhase } from "@/services/scoring";
import type { ProgrammingLanguage } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function ProblemDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ contest?: string }>;
}) {
  const { slug } = await params;
  const { contest: contestSlug } = await searchParams;
  const user = await getCurrentUser();

  const problem = await prisma.problem.findUnique({
    where: { slug },
    include: {
      topics: { select: { topic: { select: { id: true, slug: true, name: true } } } },
      // SECURITY: Never query hidden test case inputs/outputs for the client page.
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
      _count: { select: { testCases: true } },
    },
  });

  if (!problem || (problem.status !== "PUBLISHED" && user?.role !== "ADMIN")) {
    notFound();
  }

  let contestId: string | undefined;
  if (contestSlug) {
    const contest = await prisma.contest.findUnique({
      where: { slug: contestSlug },
      select: { id: true, startTime: true, endTime: true },
    });
    if (contest) {
      if (getContestPhase(contest.startTime, contest.endTime) === "UPCOMING" && user?.role !== "ADMIN") {
        notFound();
      }
      contestId = contest.id;
    }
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

  return (
    <ProblemWorkspace
      isAuthenticated={Boolean(user)}
      contestId={contestId}
      problem={{
        id: problem.id,
        number: problem.number,
        slug: problem.slug,
        title: problem.title,
        difficulty: problem.difficulty,
        description: problem.description,
        inputFormat: problem.inputFormat,
        outputFormat: problem.outputFormat,
        constraints: problem.constraints,
        hints: Array.isArray(problem.hints) ? (problem.hints as string[]) : [],
        starterCode: problem.starterCode as Record<ProgrammingLanguage, string>,
        companyTags: problem.companyTags,
        timeLimitMs: problem.timeLimitMs,
        memoryLimitKb: problem.memoryLimitKb,
        editorialAccess: problem.editorialAccess,
        editorial: canViewEditorial ? problem.editorial : null,
        canViewEditorial,
        topics: problem.topics.map((t) => t.topic),
        sampleTestCases: problem.testCases,
        totalTestCaseCount: problem._count.testCases,
        acceptanceRate: totalSubs > 0 ? Math.round((acceptedSubs / totalSubs) * 1000) / 10 : 0,
        isSolved: Boolean(hasSolved),
      }}
    />
  );
}
