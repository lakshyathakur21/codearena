import type { Difficulty } from "@prisma/client";
import { DIFFICULTY_META } from "@/lib/constants";

export function calculateLevel(xp: number): number {
  if (xp <= 0) return 1;
  return Math.floor(Math.sqrt(xp / 100)) + 1;
}

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return (level - 1) * (level - 1) * 100;
}

export function calculateProblemPoints(difficulty: Difficulty): number {
  return DIFFICULTY_META[difficulty].points;
}

export function calculateProblemXp(difficulty: Difficulty): number {
  return DIFFICULTY_META[difficulty].xp;
}

export interface LeaderboardEntryInput {
  userId: string;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  contestRating: number;
  xp: number;
  level: number;
  isDemo: boolean;
  createdAt: Date;
  solvedDifficulties: Difficulty[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  contestRating: number;
  xp: number;
  level: number;
  isDemo: boolean;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  problemPoints: number;
  rankScore: number;
}

/**
 * Computes global/period leaderboard rankings.
 * Each distinct solved problem counts exactly once (caller passes deduplicated difficulties).
 * Formula: rankScore = problemPoints + Math.max(0, contestRating - 1200) * 0.5
 */
export function computeLeaderboardRankings(
  entries: LeaderboardEntryInput[]
): LeaderboardEntry[] {
  const scored = entries.map((entry) => {
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let problemPoints = 0;

    for (const d of entry.solvedDifficulties) {
      if (d === "EASY") easySolved++;
      else if (d === "MEDIUM") mediumSolved++;
      else if (d === "HARD") hardSolved++;
      problemPoints += calculateProblemPoints(d);
    }

    const totalSolved = easySolved + mediumSolved + hardSolved;
    const ratingBonus = Math.max(0, entry.contestRating - 1200) * 0.5;
    const rankScore = Math.round((problemPoints + ratingBonus) * 10) / 10;

    return {
      userId: entry.userId,
      username: entry.username,
      name: entry.name,
      avatarUrl: entry.avatarUrl,
      contestRating: entry.contestRating,
      xp: entry.xp,
      level: entry.level,
      isDemo: entry.isDemo,
      totalSolved,
      easySolved,
      mediumSolved,
      hardSolved,
      problemPoints,
      rankScore,
      createdAtMs: entry.createdAt.getTime(),
    };
  });

  scored.sort((a, b) => {
    if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
    if (b.totalSolved !== a.totalSolved) return b.totalSolved - a.totalSolved;
    if (b.contestRating !== a.contestRating) return b.contestRating - a.contestRating;
    return a.createdAtMs - b.createdAtMs;
  });

  return scored.map(({ createdAtMs: _, ...row }, idx) => ({
    rank: idx + 1,
    ...row,
  }));
}

export function normalizeDateUtc(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * Computes updated coding streak given the previous active date and current submission date.
 */
export function computeUpdatedStreak(
  currentStreak: number,
  longestStreak: number,
  lastActiveDate: Date | null,
  now: Date
): { currentStreak: number; longestStreak: number; lastActiveDate: Date } {
  const today = normalizeDateUtc(now);
  if (!lastActiveDate) {
    return {
      currentStreak: 1,
      longestStreak: Math.max(longestStreak, 1),
      lastActiveDate: today,
    };
  }

  const last = normalizeDateUtc(lastActiveDate);
  const diffDays = Math.round((today.getTime() - last.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return {
      currentStreak: Math.max(currentStreak, 1),
      longestStreak: Math.max(longestStreak, currentStreak, 1),
      lastActiveDate: last,
    };
  }

  if (diffDays === 1) {
    const next = currentStreak + 1;
    return {
      currentStreak: next,
      longestStreak: Math.max(longestStreak, next),
      lastActiveDate: today,
    };
  }

  return {
    currentStreak: 1,
    longestStreak: Math.max(longestStreak, 1),
    lastActiveDate: today,
  };
}

export type ContestPhase = "UPCOMING" | "ACTIVE" | "PAST";

export function getContestPhase(startTime: Date, endTime: Date, now = new Date()): ContestPhase {
  if (now < startTime) return "UPCOMING";
  if (now > endTime) return "PAST";
  return "ACTIVE";
}

export interface ContestSubmissionRecord {
  problemId: string;
  verdict: string;
  createdAt: Date;
}

export interface ContestScoreResult {
  score: number;
  solvedCount: number;
  penaltyMinutes: number;
  finishTime: Date | null;
}

/**
 * ICPC-style point scoring with 20-minute penalty per wrong attempt before first AC.
 */
export function computeContestParticipantScore(
  contestStart: Date,
  problemPointsMap: Map<string, number>,
  submissions: ContestSubmissionRecord[]
): ContestScoreResult {
  const ordered = [...submissions].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  );

  const solved = new Set<string>();
  const wrongAttempts = new Map<string, number>();
  let score = 0;
  let penaltyMinutes = 0;
  let finishTime: Date | null = null;

  for (const sub of ordered) {
    const pts = problemPointsMap.get(sub.problemId);
    if (pts === undefined) continue;
    if (solved.has(sub.problemId)) continue;

    if (sub.verdict === "ACCEPTED") {
      solved.add(sub.problemId);
      score += pts;
      const elapsedMin = Math.max(
        0,
        Math.floor((sub.createdAt.getTime() - contestStart.getTime()) / 60_000)
      );
      const wrong = wrongAttempts.get(sub.problemId) ?? 0;
      penaltyMinutes += elapsedMin + wrong * 20;
      if (!finishTime || sub.createdAt > finishTime) {
        finishTime = sub.createdAt;
      }
    } else if (sub.verdict !== "PENDING" && sub.verdict !== "INTERNAL_ERROR") {
      wrongAttempts.set(sub.problemId, (wrongAttempts.get(sub.problemId) ?? 0) + 1);
    }
  }

  return {
    score,
    solvedCount: solved.size,
    penaltyMinutes,
    finishTime,
  };
}
