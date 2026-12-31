"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Info, Medal, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Skeleton } from "@/components/ui/primitives";

interface LeaderboardRow {
  rank: number;
  userId: string;
  username: string;
  name: string | null;
  contestRating: number;
  xp: number;
  level: number;
  isDemo: boolean;
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  rankScore: number;
}

export default function LeaderboardPage() {
  const [period, setPeriod] = useState<"global" | "weekly" | "monthly">("global");
  const [rankings, setRankings] = useState<LeaderboardRow[]>([]);
  const [formula, setFormula] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?period=${period}`)
      .then((r) => r.json())
      .then((d) => {
        setRankings(d.rankings || []);
        setFormula(d.algorithm?.formula || "");
      })
      .finally(() => setLoading(false));
  }, [period]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="h-7 w-7 text-amber-500" /> Leaderboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ranked strictly by distinct accepted problems and contest rating.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-card p-1 text-xs">
          {(["global", "weekly", "monthly"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3.5 py-1.5 font-medium capitalize transition-colors cursor-pointer ${
                period === p
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {formula && (
        <Card className="border-primary/25 bg-primary/5">
          <CardContent className="flex items-start gap-3 p-4 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-foreground">Scoring Algorithm</p>
              <code className="mt-1 block font-mono text-primary">{formula}</code>
              <p className="mt-1">
                Duplicate accepted submissions never add extra solved counts or points.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base capitalize">{period} Rankings</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Developer</th>
                <th className="px-4 py-3 text-center">Solved (E/M/H)</th>
                <th className="px-4 py-3 text-right">Rating</th>
                <th className="px-4 py-3 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr><td colSpan={5} className="p-4"><Skeleton className="h-24 w-full" /></td></tr>
              ) : rankings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-muted-foreground">
                    No ranked users yet.
                  </td>
                </tr>
              ) : (
                rankings.map((r) => (
                  <tr key={r.userId} className="hover:bg-muted/40">
                    <td className="px-4 py-3.5 font-mono font-semibold">
                      {r.rank <= 3 ? (
                        <span className="inline-flex items-center gap-1">
                          <Medal
                            className={`h-4 w-4 ${
                              r.rank === 1
                                ? "text-amber-400"
                                : r.rank === 2
                                ? "text-slate-300"
                                : "text-amber-700"
                            }`}
                          />
                          #{r.rank}
                        </span>
                      ) : (
                        `#${r.rank}`
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/u/${r.username}`}
                        className="font-medium hover:text-primary inline-flex items-center gap-2"
                      >
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-xs font-semibold text-white">
                          {r.username.slice(0, 1).toUpperCase()}
                        </span>
                        <span>{r.name || r.username}</span>
                        <span className="text-xs text-muted-foreground">@{r.username}</span>
                        {r.isDemo && <Badge variant="outline" className="text-[10px]">Demo</Badge>}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono text-xs">
                      <span className="font-semibold text-foreground mr-2">{r.totalSolved}</span>
                      <span className="text-emerald-500">{r.easySolved}</span>/
                      <span className="text-amber-500">{r.mediumSolved}</span>/
                      <span className="text-rose-500">{r.hardSolved}</span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs">
                      {r.contestRating}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-primary">
                      {r.rankScore.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
