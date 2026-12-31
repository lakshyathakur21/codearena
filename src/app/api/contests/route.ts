import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { handleApiError } from "@/lib/security";
import { getContestPhase } from "@/services/scoring";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const contests = await prisma.contest.findMany({
      where: user?.role === "ADMIN" ? {} : { isPublished: true },
      orderBy: { startTime: "desc" },
      include: {
        _count: {
          select: { problems: true, participants: true },
        },
        ...(user
          ? {
              participants: {
                where: { userId: user.id },
                select: { id: true, score: true, solvedCount: true, penaltyMinutes: true },
              },
            }
          : {}),
      },
    });

    const now = new Date();
    const enriched = contests.map((c) => {
      const phase = getContestPhase(c.startTime, c.endTime, now);
      return {
        id: c.id,
        slug: c.slug,
        title: c.title,
        description: c.description,
        startTime: c.startTime,
        endTime: c.endTime,
        isDemo: c.isDemo,
        phase,
        problemCount: c._count.problems,
        participantCount: c._count.participants,
        isRegistered: user ? (c.participants?.length ?? 0) > 0 : false,
      };
    });

    return NextResponse.json({
      upcoming: enriched.filter((c) => c.phase === "UPCOMING").sort((a, b) => a.startTime.getTime() - b.startTime.getTime()),
      active: enriched.filter((c) => c.phase === "ACTIVE"),
      past: enriched.filter((c) => c.phase === "PAST"),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
