"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Lock, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Skeleton } from "@/components/ui/primitives";
import { DIFFICULTY_META } from "@/lib/constants";
import type { Difficulty } from "@prisma/client";

interface ContestDetail {
  id: string;
  slug: string;
  title: string;
  description: string;
  rules: string;
  startTime: string;
  endTime: string;
  phase: "UPCOMING" | "ACTIVE" | "PAST";
  isRegistered: boolean;
  canViewProblems: boolean;
  problems: {
    label: string;
    points: number;
    solved: boolean;
    problem: { id: string; number: number; slug: string; title: string; difficulty: Difficulty };
  }[];
  leaderboard: {
    rank: number;
    username: string;
    score: number;
    solvedCount: number;
    penaltyMinutes: number;
    isDemo: boolean;
  }[];
}

export default function ContestDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [contest, setContest] = useState<ContestDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/contests/${slug}`);
    const data = await res.json();
    setContest(data.contest || null);
    setLoading(false);
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function register() {
    if (!contest) return;
    const res = await fetch(`/api/contests/${contest.id}/register`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Sign in required");
      return;
    }
    toast.success("Registered for contest!");
    load();
  }

  if (loading) {
    return <div className="mx-auto max-w-6xl p-8"><Skeleton className="h-64 w-full" /></div>;
  }

  if (!contest) {
    return <div className="mx-auto max-w-6xl p-12 text-center text-muted-foreground">Contest not found.</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Badge variant={contest.phase === "ACTIVE" ? "success" : contest.phase === "UPCOMING" ? "default" : "outline"}>
            {contest.phase}
          </Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{contest.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{contest.description}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Window: {new Date(contest.startTime).toLocaleString()} — {new Date(contest.endTime).toLocaleString()}
          </p>
        </div>
        {contest.phase !== "PAST" && !contest.isRegistered && (
          <Button onClick={register}>Register for Contest</Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Contest Problems</CardTitle>
            </CardHeader>
            <CardContent>
              {!contest.canViewProblems ? (
                <div className="flex flex-col items-center py-10 text-center text-muted-foreground">
                  <Lock className="mb-3 h-8 w-8" />
                  <p className="font-medium text-foreground">Problems Locked</p>
                  <p className="mt-1 text-xs">
                    Problem statements remain hidden on the server until the contest begins.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {contest.problems.map((cp) => (
                    <Link
                      key={cp.label}
                      href={`/problems/${cp.problem.slug}?contest=${contest.slug}`}
                      className="flex items-center justify-between rounded-lg border border-border p-3.5 hover:border-primary/40 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 font-mono text-xs font-bold text-primary">
                          {cp.label}
                        </span>
                        <div>
                          <p className="font-medium text-sm">{cp.problem.title}</p>
                          <p className="text-xs text-muted-foreground">{cp.points} pts</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {cp.solved && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                        <span className={`rounded border px-2 py-0.5 text-xs ${DIFFICULTY_META[cp.problem.difficulty].badgeClass}`}>
                          {DIFFICULTY_META[cp.problem.difficulty].label}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rules & Scoring</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground leading-relaxed">
                {contest.rules}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" /> Standings
            </CardTitle>
          </CardHeader>
          <CardContent>
            {contest.leaderboard.length === 0 ? (
              <p className="text-sm text-muted-foreground">No participants registered yet.</p>
            ) : (
              <div className="divide-y divide-border/60 text-sm">
                {contest.leaderboard.map((row) => (
                  <div key={row.username} className="flex items-center justify-between py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="w-5 font-mono text-xs text-muted-foreground">
                        #{row.rank}
                      </span>
                      <Link href={`/u/${row.username}`} className="font-medium hover:text-primary">
                        {row.username}
                      </Link>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <p className="font-semibold text-foreground">{row.score} pts</p>
                      <p className="text-muted-foreground">{row.penaltyMinutes}m pen</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
