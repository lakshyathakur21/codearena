import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Calendar, Flame, Github, Trophy, Zap } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { VERDICT_META, LANGUAGE_MAP } from "@/lib/constants";
import { formatRelativeDate, safeExternalUrl } from "@/lib/utils";
import { normalizeDateUtc } from "@/services/scoring";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" }, isActive: true },
    select: {
      id: true,
      username: true,
      name: true,
      avatarUrl: true,
      bio: true,
      githubUrl: true,
      xp: true,
      level: true,
      contestRating: true,
      currentStreak: true,
      longestStreak: true,
      isDemo: true,
      createdAt: true,
    },
  });

  if (!user) notFound();

  const end = normalizeDateUtc(new Date());
  const start = new Date(end.getTime() - 167 * 24 * 60 * 60 * 1000); // 24 weeks

  const [solved, activities, achievements, recentSubmissions] = await Promise.all([
    prisma.submission.findMany({
      where: { userId: user.id, verdict: "ACCEPTED" },
      distinct: ["problemId"],
      select: {
        problem: {
          select: {
            difficulty: true,
            topics: { select: { topic: { select: { slug: true, name: true } } } },
          },
        },
      },
    }),
    prisma.userActivity.findMany({
      where: { userId: user.id, date: { gte: start, lte: end } },
    }),
    prisma.userAchievement.findMany({
      where: { userId: user.id },
      include: { achievement: true },
      orderBy: { unlockedAt: "desc" },
    }),
    prisma.submission.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        language: true,
        verdict: true,
        createdAt: true,
        problem: { select: { slug: true, title: true, number: true } },
      },
    }),
  ]);

  const actMap = new Map(
    activities.map((a) => [a.date.toISOString().slice(0, 10), a.submissionsCount])
  );

  const heatmapCells: { date: string; count: number }[] = [];
  for (let i = 0; i < 168; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const key = d.toISOString().slice(0, 10);
    heatmapCells.push({ date: key, count: actMap.get(key) ?? 0 });
  }

  const easy = solved.filter((s) => s.problem.difficulty === "EASY").length;
  const medium = solved.filter((s) => s.problem.difficulty === "MEDIUM").length;
  const hard = solved.filter((s) => s.problem.difficulty === "HARD").length;

  const topicMap = new Map<string, { name: string; count: number }>();
  for (const s of solved) {
    for (const pt of s.problem.topics) {
      const prev = topicMap.get(pt.topic.slug);
      topicMap.set(pt.topic.slug, { name: pt.topic.name, count: (prev?.count ?? 0) + 1 });
    }
  }
  const topTopics = Array.from(topicMap.values()).sort((a, b) => b.count - a.count).slice(0, 8);
  const safeGithub = safeExternalUrl(user.githubUrl);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 text-3xl font-bold text-white">
            {user.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{user.name || user.username}</h1>
              <span className="text-sm text-muted-foreground">@{user.username}</span>
              {user.isDemo && <Badge variant="outline">Demo Account</Badge>}
            </div>
            {user.bio && <p className="text-sm text-muted-foreground max-w-2xl">{user.bio}</p>}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Joined {user.createdAt.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
              </span>
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-primary" /> Level {user.level} ({user.xp} XP)
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-amber-500" /> Streak: {user.currentStreak}d (best {user.longestStreak}d)
              </span>
              <span className="inline-flex items-center gap-1">
                <Trophy className="h-3.5 w-3.5 text-blue-400" /> Rating {user.contestRating}
              </span>
              {safeGithub && (
                <a
                  href={safeGithub}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <Github className="h-3.5 w-3.5" /> GitHub
                </a>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-emerald-500/10 px-4 py-2">
              <p className="text-lg font-bold text-emerald-500">{easy}</p>
              <p className="text-[11px] text-muted-foreground">Easy</p>
            </div>
            <div className="rounded-lg bg-amber-500/10 px-4 py-2">
              <p className="text-lg font-bold text-amber-500">{medium}</p>
              <p className="text-[11px] text-muted-foreground">Medium</p>
            </div>
            <div className="rounded-lg bg-rose-500/10 px-4 py-2">
              <p className="text-lg font-bold text-rose-500">{hard}</p>
              <p className="text-[11px] text-muted-foreground">Hard</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Heatmap */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Coding Activity (Last 24 Weeks)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
              {heatmapCells.map((cell) => {
                const color =
                  cell.count === 0
                    ? "bg-muted"
                    : cell.count === 1
                    ? "bg-emerald-900/80"
                    : cell.count <= 3
                    ? "bg-emerald-700"
                    : cell.count <= 5
                    ? "bg-emerald-500"
                    : "bg-emerald-300";
                return (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} submission(s)`}
                    className={`h-3.5 w-3.5 rounded-[3px] ${color}`}
                  />
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-primary" /> Achievements ({achievements.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {achievements.length === 0 ? (
              <p className="text-sm text-muted-foreground">No badges unlocked yet.</p>
            ) : (
              <div className="space-y-2.5">
                {achievements.map((ua) => (
                  <div key={ua.id} className="rounded-lg border border-border p-3">
                    <p className="font-semibold text-sm">{ua.achievement.name}</p>
                    <p className="text-xs text-muted-foreground">{ua.achievement.description}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Topic Strengths & Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {topTopics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No solved topics yet.</p>
              ) : (
                topTopics.map((t) => (
                  <Badge key={t.name} variant="secondary">
                    {t.name}: {t.count}
                  </Badge>
                ))
              )}
            </div>

            <div className="divide-y divide-border/60 border-t border-border pt-2 text-sm">
              {recentSubmissions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2">
                  <Link href={`/problems/${s.problem.slug}`} className="hover:text-primary truncate">
                    #{s.problem.number} {s.problem.title}
                  </Link>
                  <span className={`ml-2 shrink-0 text-xs font-medium ${VERDICT_META[s.verdict].textClass}`}>
                    {LANGUAGE_MAP[s.language].extension.toUpperCase()} · {VERDICT_META[s.verdict].shortLabel} · {formatRelativeDate(s.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
