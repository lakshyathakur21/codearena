import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";
import { getContestPhase } from "@/services/scoring";
import { evaluateUserAchievements } from "@/services/achievements";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }

    const user = await requireApiUser();
    const { id } = await context.params;

    const contest = await prisma.contest.findFirst({
      where: { OR: [{ id }, { slug: id }], isPublished: true },
    });
    if (!contest) {
      return jsonError("Contest not found", 404);
    }

    if (getContestPhase(contest.startTime, contest.endTime) === "PAST") {
      return jsonError("Registration for this contest has closed", 400);
    }

    const participant = await prisma.contestParticipant.upsert({
      where: { contestId_userId: { contestId: contest.id, userId: user.id } },
      update: {},
      create: { contestId: contest.id, userId: user.id },
    });

    const newlyUnlocked = await evaluateUserAchievements(user.id);

    return NextResponse.json({
      participant,
      newlyUnlockedAchievements: newlyUnlocked,
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
