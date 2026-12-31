"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Flame,
  Target,
  TrendingUp,
  Trophy,
  Zap,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { DIFFICULTY_META, LANGUAGE_MAP, VERDICT_META } from "@/lib/constants";
import { formatRelativeDate, formatRuntime } from "@/lib/utils";
import type { Difficulty, ProgrammingLanguage, Verdict } from "@prisma/client";

interface DashboardStatsPayload {
  stats: {
    totalSolved: number;
    totalProblems: number;
    easySolved: number;
    easyTotal: number;
    mediumSolved: number;
    mediumTotal: number;
    hardSolved: number;
    hardTotal: number;
    totalSubmissions: number;
    acceptedSubmissions: number;
    acceptanceRate: number;
    currentStreak: number;
    longestStreak: number;
    xp: number;
    level: number;
    contestRating: number;
  };
  recentSubmissions: {
    id: string;
    language: ProgrammingLanguage;
    verdict: Verdict;
    executionTimeMs: number | null;
    createdAt: string;
    problem: { number: number; slug: string; title: string; difficulty: Difficulty };
  }[];
  topicPerformance: { slug: string; name: string; solved: number; total: number; accuracy: number }[];
  recommendedProblems: {
    id: string;
    number: number;
    slug: string;
    title: string;
    difficulty: Difficulty;
    topics: { slug: string; name: string }[];
  }[];
  recentContests: {
    id: string;
    score: number;
    solvedCount: number;
    penaltyMinutes: number;
    contest: { slug: string; title: string; startTime: string };
  }[];
  achievements: { id: string; name: string; description: string; xpReward: number }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardStatsPayload | null>(null);
  const [activity, setActivity] = useState<
    { date: string; label: string; submissions: number; accepted: number }[]
  >([]);
  const [username, setUsername] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/dashboard/stats").then((r) => r.json()),
      fetch("/api/dashboard/activity?days=7").then((r) => r.json()),
    ])
      .then(([me, stats, act]) => {
        if (stats.error) throw new Error(stats.error);
        setUsername(me.user?.name || me.user?.username || "Coder");
        setData(stats);
        setActivity(act.activity || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-center text-rose-500">
        {error || "Unable to load dashboard."}
      </div>
    );
  }

  const { stats } = data;
  const levelBase = (stats.level - 1) * (stats.level - 1) * 100;
  const nextLevelXp = stats.level * stats.level * 100;
  const xpProgress = Math.min(
    100,
    Math.round(((stats.xp - levelBase) / Math.max(1, nextLevelXp - levelBase)) * 100)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Welcome back, {username}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            All metrics are calculated dynamically from your PostgreSQL submission history.
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2 text-xs">
          <Zap className="h-4 w-4 text-primary" />
          <div>
            <p className="font-semibold">
              Level {stats.level} · {stats.xp} XP
            </p>
            <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${xpProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">Problems Solved</span>
              <Target className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {stats.totalSolved}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                / {stats.totalProblems}
              </span>
            </p>
            <div className="mt-3 flex gap-3 text-xs">
              <span className="text-emerald-500">E: {stats.easySolved}</span>
              <span className="text-amber-500">M: {stats.mediumSolved}</span>
              <span className="text-rose-500">H: {stats.hardSolved}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">Acceptance Rate</span>
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {stats.acceptanceRate.toFixed(1)}%
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              {stats.acceptedSubmissions} accepted / {stats.totalSubmissions} total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">Coding Streak</span>
              <Flame className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {stats.currentStreak}
              <span className="ml-1 text-sm font-normal text-muted-foreground">days</span>
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              Longest streak: {stats.longestStreak} days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">Contest Rating</span>
              <Trophy className="h-4 w-4 text-blue-400" />
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">{stats.contestRating}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              {data.achievements.length} badges unlocked
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts & Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Weekly Activity</CardTitle>
            <CardDescription>Submissions vs accepted solutions over the last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activity}>
                <defs>
                  <linearGradient id="colorSub" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorAcc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0e1526",
                    borderColor: "#1e293b",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="submissions"
                  name="Submissions"
                  stroke="#7c3aed"
                  fill="url(#colorSub)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="accepted"
                  name="Accepted"
                  stroke="#10b981"
                  fill="url(#colorAcc)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Difficulty Progress</CardTitle>
            <CardDescription>Distinct solved problems per tier</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {[
              { label: "Easy", solved: stats.easySolved, total: stats.easyTotal, color: "bg-emerald-500" },
              { label: "Medium", solved: stats.mediumSolved, total: stats.mediumTotal, color: "bg-amber-500" },
              { label: "Hard", solved: stats.hardSolved, total: stats.hardTotal, color: "bg-rose-500" },
            ].map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{row.label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {row.solved} / {row.total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${row.color} transition-all`}
                    style={{
                      width: `${row.total > 0 ? Math.min(100, (row.solved / row.total) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}

            <div className="pt-2 border-t border-border">
              <p className="text-xs font-medium mb-2 flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-primary" /> Unlocked Badges
              </p>
              {data.achievements.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Solve your first problem to unlock First Blood.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {data.achievements.slice(0, 4).map((a) => (
                    <Badge key={a.id} variant="default" className="text-[11px]">
                      {a.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Topic performance + Recommended */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Topic Performance</CardTitle>
            <CardDescription>Coverage across published problem categories</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.topicPerformance.slice(0, 8).map((t) => (
              <div key={t.slug} className="flex items-center gap-3 text-sm">
                <Link
                  href={`/problems?topic=${t.slug}`}
                  className="w-36 truncate hover:text-primary"
                >
                  {t.name}
                </Link>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                    style={{ width: `${t.accuracy}%` }}
                  />
                </div>
                <span className="w-12 text-right font-mono text-xs text-muted-foreground tabular-nums">
                  {t.solved}/{t.total}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recommended Next</CardTitle>
              <CardDescription>Unsolved challenges tailored to your progress</CardDescription>
            </div>
            <Link href="/problems" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              Browse <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.recommendedProblems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Incredible — you have solved every published problem!
              </p>
            ) : (
              data.recommendedProblems.map((p) => (
                <Link
                  key={p.id}
                  href={`/problems/${p.slug}`}
                  className="flex items-center justify-between rounded-lg border border-border p-3 hover:border-primary/40 transition-colors"
                >
                  <div>
                    <p className="font-medium text-sm">
                      <span className="mr-2 font-mono text-xs text-muted-foreground">
                        #{p.number}
                      </span>
                      {p.title}
                    </p>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium ${DIFFICULTY_META[p.difficulty].badgeClass}`}
                  >
                    {DIFFICULTY_META[p.difficulty].label}
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Submissions & Contests */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Submissions</CardTitle>
            <Link href="/submissions" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentSubmissions.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No submissions yet. Pick a problem to submit your first solution.
              </p>
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {data.recentSubmissions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <Link
                        href={`/problems/${s.problem.slug}`}
                        className="font-medium hover:text-primary"
                      >
                        {s.problem.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {LANGUAGE_MAP[s.language].label} · {formatRuntime(s.executionTimeMs)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-semibold ${VERDICT_META[s.verdict].textClass}`}>
                        {VERDICT_META[s.verdict].label}
                      </span>
                      <p className="text-[11px] text-muted-foreground">
                        {formatRelativeDate(s.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Contests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentContests.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Not registered for any contests yet.
              </p>
            ) : (
              data.recentContests.map((c) => (
                <Link
                  key={c.id}
                  href={`/contests/${c.contest.slug}`}
                  className="block rounded-lg border border-border p-3 text-sm hover:border-primary/40"
                >
                  <p className="font-medium">{c.contest.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Score: {c.score} · Solved: {c.solvedCount} · Penalty: {c.penaltyMinutes}m
                  </p>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
