import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  Cpu,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  Zap,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";
import { DIFFICULTY_META } from "@/lib/constants";

export const dynamic = "force-dynamic";

async function getLandingData() {
  try {
    const [
      problemCount,
      userCount,
      submissionCount,
      contestCount,
      featuredProblems,
      popularTopics,
    ] = await Promise.all([
      prisma.problem.count({ where: { status: "PUBLISHED" } }),
      prisma.user.count({ where: { isActive: true } }),
      prisma.submission.count(),
      prisma.contest.count({ where: { isPublished: true } }),
      prisma.problem.findMany({
        where: { status: "PUBLISHED", isFeatured: true },
        orderBy: { number: "asc" },
        take: 6,
        select: {
          id: true,
          number: true,
          slug: true,
          title: true,
          difficulty: true,
          topics: { select: { topic: { select: { slug: true, name: true } } } },
        },
      }),
      prisma.topic.findMany({
        orderBy: { order: "asc" },
        take: 12,
        include: {
          _count: {
            select: { problems: { where: { problem: { status: "PUBLISHED" } } } },
          },
        },
      }),
    ]);

    return {
      dbOnline: true,
      stats: { problemCount, userCount, submissionCount, contestCount },
      featuredProblems,
      popularTopics,
    };
  } catch {
    return {
      dbOnline: false,
      stats: { problemCount: 0, userCount: 0, submissionCount: 0, contestCount: 0 },
      featuredProblems: [],
      popularTopics: [],
    };
  }
}

export default async function HomePage() {
  const { dbOnline, stats, featuredProblems, popularTopics } = await getLandingData();

  return (
    <div className="relative overflow-hidden">
      {/* Subtle hero background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.22),transparent_65%)]"
      />

      {/* HERO */}
      <section className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-medium text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            Sandboxed Multi-Language Coding Arena
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
            Master Coding.{" "}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
              Build Your Future.
            </span>
          </h1>

          <p className="mt-6 text-lg text-muted-foreground leading-relaxed">
            Sharpen algorithms and data structures in a VS Code-grade Monaco workspace.
            Execute C, C++, Java, Python, and JavaScript inside isolated sandboxes,
            compete in timed contests, and track every milestone with live analytics.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link href="/register">
                Start Practicing
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/problems">Explore Problems</Link>
            </Button>
          </div>
        </div>

        {/* Live database stats */}
        <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: "Published Problems", value: stats.problemCount, icon: Code2 },
            { label: "Active Developers", value: stats.userCount, icon: Zap },
            { label: "Total Submissions", value: stats.submissionCount, icon: Terminal },
            { label: "Hosted Contests", value: stats.contestCount, icon: Trophy },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="bg-card/80 backdrop-blur">
                <CardContent className="p-5 text-center">
                  <Icon className="mx-auto mb-2 h-5 w-5 text-primary" />
                  <p className="text-2xl font-bold tabular-nums">
                    {dbOnline ? item.value.toLocaleString() : "—"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {!dbOnline && (
          <p className="mt-4 text-center text-xs text-amber-500">
            Database connection is not active yet. Configure DATABASE_URL and run migrations + seed to populate live metrics.
          </p>
        )}
      </section>

      {/* FEATURED PROBLEMS */}
      <section className="border-y border-border/60 bg-card/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Featured Challenges
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Curated algorithmic problems pulled directly from PostgreSQL.
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/problems">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {featuredProblems.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredProblems.map((p) => (
                <Link key={p.id} href={`/problems/${p.slug}`} className="group">
                  <Card className="h-full transition-all hover:border-primary/50 hover:shadow-md">
                    <CardContent className="flex h-full flex-col justify-between p-5">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted-foreground">
                            #{p.number}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-xs font-medium ${DIFFICULTY_META[p.difficulty].badgeClass}`}
                          >
                            {DIFFICULTY_META[p.difficulty].label}
                          </span>
                        </div>
                        <h3 className="mt-3 text-base font-semibold group-hover:text-primary transition-colors">
                          {p.title}
                        </h3>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {p.topics.slice(0, 3).map(({ topic }) => (
                          <Badge key={topic.slug} variant="outline" className="text-[11px]">
                            {topic.name}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <Card className="border-dashed">
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No featured problems found yet. Run <code className="font-mono text-foreground">npm run db:seed</code> to seed sample problems.
              </CardContent>
            </Card>
          )}
        </div>
      </section>

      {/* POPULAR TOPICS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Popular Topics</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Focus your practice by core data structure or algorithmic paradigm.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          {popularTopics.length > 0 ? (
            popularTopics.map((topic) => (
              <Link
                key={topic.id}
                href={`/problems?topic=${topic.slug}`}
                className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium transition-colors hover:border-primary/50 hover:text-primary"
              >
                <span>{topic.name}</span>
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">
                  {topic._count.problems}
                </span>
              </Link>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              Topics will appear once the database is seeded.
            </p>
          )}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="border-y border-border/60 bg-card/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              How CodeArena Works
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Designed for reliable feedback, fair evaluation, and steady progression.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Pick a Problem & Language",
                desc: "Filter by difficulty, topic, or status. Code in C, C++, Java, Python, or JavaScript with per-language draft preservation.",
              },
              {
                step: "02",
                title: "Run & Verify in Isolation",
                desc: "Test sample cases or custom stdin inside an isolated Judge0 or Docker sandbox with strict CPU and memory limits.",
              },
              {
                step: "03",
                title: "Submit, Rank & Unlock",
                desc: "Evaluate against private hidden tests, record submission diffs, climb global and contest leaderboards, and earn badges.",
              },
            ].map((item) => (
              <Card key={item.step}>
                <CardContent className="p-6">
                  <span className="font-mono text-xs font-semibold text-primary">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {item.desc}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES OVERVIEW */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Cpu,
              title: "Isolated Code Execution",
              desc: "Untrusted code never touches the Next.js server. Executed via Judge0 CE or a separate Docker-sandboxed microservice.",
            },
            {
              icon: ShieldCheck,
              title: "Private Hidden Test Suites",
              desc: "Expected outputs for hidden, edge, and large test cases stay strictly server-side to guarantee honest grading.",
            },
            {
              icon: Trophy,
              title: "Timed Contests",
              desc: "Server-enforced start and end times, problem locking until launch, and real-time ICPC-style penalty rankings.",
            },
            {
              icon: BarChart3,
              title: "Live Progress Analytics",
              desc: "Real PostgreSQL dashboards tracking streaks, difficulty splits, weekly velocity, and topic strengths.",
            },
            {
              icon: MessageSquare,
              title: "Developer Community",
              desc: "Threaded discussions, likes, bookmarks, and moderation queues for reporting spoilers or abuse.",
            },
            {
              icon: CheckCircle2,
              title: "Submission Diff History",
              desc: "Filter past attempts by language or verdict, inspect saved source code, and compare revisions side by side.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title} className="bg-card/70">
                <CardContent className="p-5">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                    {f.desc}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* SAMPLE TESTIMONIAL DISCLAIMER */}
      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        <Card className="border-primary/25 bg-gradient-to-br from-violet-950/30 to-blue-950/20">
          <CardContent className="p-8 text-center">
            <Badge variant="outline" className="mb-4">
              Sample Feedback Preview (Not Live User Endorsements)
            </Badge>
            <p className="mx-auto max-w-2xl text-base text-muted-foreground">
              CodeArena displays live database metrics above and does not fabricate user
              testimonials. Once real learners submit feedback, verified reviews will appear here.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Button asChild>
                <Link href="/register">Create Free Account</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/leaderboard">View Leaderboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
