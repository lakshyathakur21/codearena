import { prisma } from "@/lib/prisma";
import { calculateLevel } from "@/services/scoring";

export interface UnlockedAchievement {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  xpReward: number;
}

/**
 * Evaluates all configured achievements against a user's real database activity
 * and awards any newly qualified badges plus their XP reward.
 */
export async function evaluateUserAchievements(
  userId: string
): Promise<UnlockedAchievement[]> {
  const [user, achievements, existingUnlocks, acceptedSubs, contestsJoined] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { xp: true, currentStreak: true, longestStreak: true },
      }),
      prisma.achievement.findMany(),
      prisma.userAchievement.findMany({
        where: { userId },
        select: { achievementId: true },
      }),
      prisma.submission.findMany({
        where: { userId, verdict: "ACCEPTED" },
        select: {
          problemId: true,
          problem: {
            select: {
              difficulty: true,
              topics: { select: { topic: { select: { slug: true } } } },
            },
          },
        },
        distinct: ["problemId"],
      }),
      prisma.contestParticipant.count({ where: { userId } }),
    ]);

  if (!user) return [];

  const unlockedSet = new Set(existingUnlocks.map((u) => u.achievementId));
  const totalSolved = acceptedSubs.length;
  const hardSolved = acceptedSubs.filter((s) => s.problem.difficulty === "HARD").length;
  const mediumSolved = acceptedSubs.filter((s) => s.problem.difficulty === "MEDIUM").length;
  const maxStreak = Math.max(user.currentStreak, user.longestStreak);

  const topicCounts = new Map<string, number>();
  for (const sub of acceptedSubs) {
    for (const pt of sub.problem.topics) {
      topicCounts.set(pt.topic.slug, (topicCounts.get(pt.topic.slug) ?? 0) + 1);
    }
  }

  const newlyUnlocked: UnlockedAchievement[] = [];
  let bonusXp = 0;

  for (const ach of achievements) {
    if (unlockedSet.has(ach.id)) continue;

    let qualified = false;
    switch (ach.category) {
      case "PROBLEMS":
        qualified = totalSolved >= ach.threshold;
        break;
      case "HARD":
        qualified = hardSolved >= ach.threshold;
        break;
      case "MEDIUM":
        qualified = mediumSolved >= ach.threshold;
        break;
      case "STREAK":
        qualified = maxStreak >= ach.threshold;
        break;
      case "TOPIC":
        qualified = ach.topicSlug
          ? (topicCounts.get(ach.topicSlug) ?? 0) >= ach.threshold
          : false;
        break;
      case "CONTEST":
        qualified = contestsJoined >= ach.threshold;
        break;
      default:
        qualified = false;
    }

    if (qualified) {
      await prisma.userAchievement.create({
        data: { userId, achievementId: ach.id },
      });
      bonusXp += ach.xpReward;
      newlyUnlocked.push({
        id: ach.id,
        slug: ach.slug,
        name: ach.name,
        description: ach.description,
        icon: ach.icon,
        xpReward: ach.xpReward,
      });
    }
  }

  if (bonusXp > 0) {
    const newXp = user.xp + bonusXp;
    await prisma.user.update({
      where: { id: userId },
      data: {
        xp: newXp,
        level: calculateLevel(newXp),
      },
    });
  }

  return newlyUnlocked;
}
