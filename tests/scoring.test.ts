import { describe, expect, it } from "vitest";
import {
  calculateLevel,
  computeContestParticipantScore,
  computeLeaderboardRankings,
  computeUpdatedStreak,
  getContestPhase,
} from "@/services/scoring";

describe("scoring & ranking service", () => {
  it("computes XP levels progressively", () => {
    expect(calculateLevel(0)).toBe(1);
    expect(calculateLevel(99)).toBe(1);
    expect(calculateLevel(100)).toBe(2);
    expect(calculateLevel(400)).toBe(3);
  });

  it("ranks leaderboard entries by distinct problem score + rating bonus", () => {
    const rankings = computeLeaderboardRankings([
      {
        userId: "u1",
        username: "alice",
        name: "Alice",
        avatarUrl: null,
        contestRating: 1200,
        xp: 100,
        level: 2,
        isDemo: false,
        createdAt: new Date("2026-01-01"),
        solvedDifficulties: ["EASY", "MEDIUM"], // 10 + 25 = 35
      },
      {
        userId: "u2",
        username: "bob",
        name: "Bob",
        avatarUrl: null,
        contestRating: 1300, // +50 bonus
        xp: 50,
        level: 1,
        isDemo: false,
        createdAt: new Date("2026-01-02"),
        solvedDifficulties: ["HARD"], // 50 + 50 = 100
      },
    ]);

    expect(rankings[0].username).toBe("bob");
    expect(rankings[0].rank).toBe(1);
    expect(rankings[0].rankScore).toBe(100);
    expect(rankings[1].username).toBe("alice");
    expect(rankings[1].rankScore).toBe(35);
  });

  it("updates daily coding streaks accurately", () => {
    const day1 = new Date("2026-05-01T10:00:00Z");
    const day2 = new Date("2026-05-02T08:00:00Z");
    const day5 = new Date("2026-05-05T12:00:00Z");

    const s1 = computeUpdatedStreak(0, 0, null, day1);
    expect(s1.currentStreak).toBe(1);
    expect(s1.longestStreak).toBe(1);

    // Same day does not increment again
    const sSame = computeUpdatedStreak(1, 1, s1.lastActiveDate, day1);
    expect(sSame.currentStreak).toBe(1);

    // Next day increments streak
    const s2 = computeUpdatedStreak(1, 1, s1.lastActiveDate, day2);
    expect(s2.currentStreak).toBe(2);
    expect(s2.longestStreak).toBe(2);

    // Gap resets current streak while preserving longest
    const sGap = computeUpdatedStreak(2, 2, s2.lastActiveDate, day5);
    expect(sGap.currentStreak).toBe(1);
    expect(sGap.longestStreak).toBe(2);
  });

  it("computes contest phases server-side", () => {
    const start = new Date("2026-06-01T10:00:00Z");
    const end = new Date("2026-06-01T12:00:00Z");

    expect(getContestPhase(start, end, new Date("2026-06-01T09:59:59Z"))).toBe("UPCOMING");
    expect(getContestPhase(start, end, new Date("2026-06-01T10:30:00Z"))).toBe("ACTIVE");
    expect(getContestPhase(start, end, new Date("2026-06-01T12:00:01Z"))).toBe("PAST");
  });

  it("applies ICPC penalty minutes and ignores duplicate accepted submissions", () => {
    const start = new Date("2026-06-01T10:00:00Z");
    const points = new Map([["p1", 100], ["p2", 200]]);
    const res = computeContestParticipantScore(start, points, [
      { problemId: "p1", verdict: "WRONG_ANSWER", createdAt: new Date("2026-06-01T10:05:00Z") },
      { problemId: "p1", verdict: "ACCEPTED", createdAt: new Date("2026-06-01T10:15:00Z") },
      // Duplicate AC must NOT add score or penalty
      { problemId: "p1", verdict: "ACCEPTED", createdAt: new Date("2026-06-01T10:25:00Z") },
    ]);

    expect(res.score).toBe(100);
    expect(res.solvedCount).toBe(1);
    expect(res.penaltyMinutes).toBe(15 + 20);
  });
});
