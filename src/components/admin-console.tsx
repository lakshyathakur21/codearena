"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Flag, Plus, Shield, Trash2, Users, Code2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, Input, Label, Skeleton, Textarea } from "@/components/ui/primitives";
import { DEFAULT_STARTER_CODE, DIFFICULTY_META } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import type { Difficulty } from "@prisma/client";

interface OverviewData {
  analytics: {
    userCount: number;
    problemCount: number;
    submissionCount: number;
    acceptanceRate: number;
    contestCount: number;
    openReportsCount: number;
  };
  users: {
    id: string;
    username: string;
    email: string;
    role: string;
    contestRating: number;
    isDemo: boolean;
    _count: { submissions: number };
  }[];
  problems: {
    id: string;
    number: number;
    slug: string;
    title: string;
    difficulty: Difficulty;
    status: string;
    _count: { testCases: number; submissions: number };
  }[];
  contests: {
    id: string;
    slug: string;
    title: string;
    startTime: string;
    endTime: string;
    _count: { problems: number; participants: number };
  }[];
  reports: {
    id: string;
    targetType: string;
    reason: string;
    status: string;
    reporter: { username: string };
    discussion: { title: string } | null;
    comment: { content: string } | null;
  }[];
}

type AdminTab = "overview" | "problems" | "contests" | "users" | "reports";

export function AdminConsole() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const [newProblem, setNewProblem] = useState({
    title: "",
    difficulty: "EASY" as Difficulty,
    description: "",
    inputFormat: "",
    outputFormat: "",
    constraints: "",
  });

  const [newTest, setNewTest] = useState({
    problemId: "",
    type: "SAMPLE" as "SAMPLE" | "HIDDEN" | "EDGE" | "LARGE",
    input: "",
    expectedOutput: "",
    explanation: "",
  });

  const [newContest, setNewContest] = useState({
    title: "",
    description: "",
    rules: "1. Each solved problem awards points once.\n2. Wrong attempts before AC add a 20-minute penalty.",
    startTime: "",
    endTime: "",
    problemIds: [] as string[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/overview");
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Failed to load admin console");
      setLoading(false);
      return;
    }
    setData(json);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createProblem(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/problems", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newProblem,
        slug: slugify(newProblem.title),
        starterCode: DEFAULT_STARTER_CODE,
        status: "PUBLISHED",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Could not create problem");
      return;
    }
    toast.success(`Created "${newProblem.title}"`);
    setNewProblem({
      title: "",
      difficulty: "EASY",
      description: "",
      inputFormat: "",
      outputFormat: "",
      constraints: "",
    });
    load();
  }

  async function deleteProblem(id: string) {
    if (!confirm("Delete this problem and all associated test cases/submissions?")) return;
    const res = await fetch(`/api/admin/problems/${id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Failed to delete problem");
    toast.success("Problem deleted");
    load();
  }

  async function addTestCase(e: React.FormEvent) {
    e.preventDefault();
    if (!newTest.problemId) return toast.error("Select a problem first");
    const res = await fetch(`/api/admin/problems/${newTest.problemId}/testcases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: newTest.type,
        input: newTest.input,
        expectedOutput: newTest.expectedOutput,
        explanation: newTest.explanation || undefined,
      }),
    });
    if (!res.ok) return toast.error("Failed to add test case");
    toast.success(`${newTest.type} test case added`);
    setNewTest({ ...newTest, input: "", expectedOutput: "", explanation: "" });
    load();
  }

  async function handleReport(id: string, status: "DISMISSED" | "ACTIONED", hideContent: boolean) {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, hideContent }),
    });
    if (!res.ok) return toast.error("Could not update report");
    toast.success(`Report marked ${status}`);
    load();
  }

  async function createContest(e: React.FormEvent) {
    e.preventDefault();
    if (!newContest.startTime || !newContest.endTime) {
      return toast.error("Start and end times are required");
    }
    const labels = "ABCDEFGHIJ";
    const res = await fetch("/api/admin/contests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newContest.title,
        slug: slugify(newContest.title),
        description: newContest.description,
        rules: newContest.rules,
        startTime: new Date(newContest.startTime).toISOString(),
        endTime: new Date(newContest.endTime).toISOString(),
        isPublished: true,
        problems: newContest.problemIds.map((problemId, idx) => ({
          problemId,
          label: labels[idx] || String(idx + 1),
          points: (idx + 1) * 100,
          order: idx,
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      return toast.error(json.error || "Failed to create contest");
    }
    toast.success(`Created contest "${newContest.title}"`);
    setNewContest({
      title: "",
      description: "",
      rules: newContest.rules,
      startTime: "",
      endTime: "",
      problemIds: [],
    });
    load();
  }

  async function deleteContest(id: string) {
    if (!confirm("Delete this contest?")) return;
    const res = await fetch(`/api/admin/contests/${id}`, { method: "DELETE" });
    if (!res.ok) return toast.error("Failed to delete contest");
    toast.success("Contest deleted");
    load();
  }

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-7xl p-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Shield className="h-7 w-7 text-primary" /> Admin Console
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-protected management for problems, private test suites, contests, and moderation.
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1 text-xs">
          {(["overview", "problems", "contests", "users", "reports"] as AdminTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 font-medium capitalize cursor-pointer ${
                tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t}
              {t === "reports" && data.analytics.openReportsCount > 0 && (
                <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
                  {data.analytics.openReportsCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Users", val: data.analytics.userCount, icon: Users },
            { label: "Problems", val: data.analytics.problemCount, icon: Code2 },
            { label: "Contests", val: data.analytics.contestCount, icon: Trophy },
            { label: "Open Reports", val: data.analytics.openReportsCount, icon: Flag },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <Card key={k.label}>
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">{k.label}</p>
                    <p className="text-3xl font-bold mt-1">{k.val}</p>
                  </div>
                  <Icon className="h-6 w-6 text-primary" />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {tab === "problems" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4" /> Create Problem
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createProblem} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2 space-y-1">
                    <Label>Title</Label>
                    <Input
                      value={newProblem.title}
                      onChange={(e) => setNewProblem({ ...newProblem, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Difficulty</Label>
                    <select
                      value={newProblem.difficulty}
                      onChange={(e) => setNewProblem({ ...newProblem, difficulty: e.target.value as Difficulty })}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="EASY">Easy</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HARD">Hard</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Description (Markdown)</Label>
                  <Textarea
                    value={newProblem.description}
                    onChange={(e) => setNewProblem({ ...newProblem, description: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Input Format</Label>
                    <Input
                      value={newProblem.inputFormat}
                      onChange={(e) => setNewProblem({ ...newProblem, inputFormat: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Output Format</Label>
                    <Input
                      value={newProblem.outputFormat}
                      onChange={(e) => setNewProblem({ ...newProblem, outputFormat: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Constraints</Label>
                  <Input
                    value={newProblem.constraints}
                    onChange={(e) => setNewProblem({ ...newProblem, constraints: e.target.value })}
                    required
                  />
                </div>
                <Button type="submit">Create Problem</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Sample / Hidden Test Case</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addTestCase} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Problem</Label>
                    <select
                      value={newTest.problemId}
                      onChange={(e) => setNewTest({ ...newTest, problemId: e.target.value })}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      required
                    >
                      <option value="">Select problem...</option>
                      {data.problems.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.number} {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label>Type</Label>
                    <select
                      value={newTest.type}
                      onChange={(e) =>
                        setNewTest({
                          ...newTest,
                          type: e.target.value as "SAMPLE" | "HIDDEN" | "EDGE" | "LARGE",
                        })
                      }
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="SAMPLE">Sample (visible)</option>
                      <option value="HIDDEN">Hidden (private)</option>
                      <option value="EDGE">Edge (private)</option>
                      <option value="LARGE">Large (private)</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Input (stdin)</Label>
                  <Textarea
                    value={newTest.input}
                    onChange={(e) => setNewTest({ ...newTest, input: e.target.value })}
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Expected Output (stdout)</Label>
                  <Textarea
                    value={newTest.expectedOutput}
                    onChange={(e) => setNewTest({ ...newTest, expectedOutput: e.target.value })}
                    className="font-mono text-xs"
                    required
                  />
                </div>
                <Button type="submit">Add Test Case</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Manage Problems ({data.problems.length})</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-4 py-2">#</th>
                    <th className="px-4 py-2">Title</th>
                    <th className="px-4 py-2">Difficulty</th>
                    <th className="px-4 py-2">Tests</th>
                    <th className="px-4 py-2">Submissions</th>
                    <th className="px-4 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.problems.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.number}</td>
                      <td className="px-4 py-2.5">
                        <Link href={`/problems/${p.slug}`} className="font-medium hover:text-primary">
                          {p.title}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded border px-2 py-0.5 text-xs ${DIFFICULTY_META[p.difficulty].badgeClass}`}>
                          {p.difficulty}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs">{p._count.testCases}</td>
                      <td className="px-4 py-2.5 text-xs">{p._count.submissions}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-rose-500"
                          onClick={() => deleteProblem(p.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === "contests" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4" /> Create Contest
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createContest} className="space-y-3">
                <div className="space-y-1">
                  <Label>Contest Title</Label>
                  <Input
                    value={newContest.title}
                    onChange={(e) => setNewContest({ ...newContest, title: e.target.value })}
                    placeholder="Weekly Round #2"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Description</Label>
                  <Textarea
                    value={newContest.description}
                    onChange={(e) => setNewContest({ ...newContest, description: e.target.value })}
                    required
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Start Time</Label>
                    <Input
                      type="datetime-local"
                      value={newContest.startTime}
                      onChange={(e) => setNewContest({ ...newContest, startTime: e.target.value })}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>End Time</Label>
                    <Input
                      type="datetime-local"
                      value={newContest.endTime}
                      onChange={(e) => setNewContest({ ...newContest, endTime: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Rules</Label>
                  <Textarea
                    value={newContest.rules}
                    onChange={(e) => setNewContest({ ...newContest, rules: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Attach Problems (click to toggle)</Label>
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-border p-2 space-y-1 text-xs">
                    {data.problems.map((p) => {
                      const selected = newContest.problemIds.includes(p.id);
                      return (
                        <label key={p.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() =>
                              setNewContest({
                                ...newContest,
                                problemIds: selected
                                  ? newContest.problemIds.filter((id) => id !== p.id)
                                  : [...newContest.problemIds, p.id],
                              })
                            }
                          />
                          <span>#{p.number} {p.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <Button type="submit">Create Contest</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Contests ({data.contests.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {data.contests.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm">
                  <div>
                    <Link href={`/contests/${c.slug}`} className="font-medium hover:text-primary">
                      {c.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {new Date(c.startTime).toLocaleString()} — {new Date(c.endTime).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {c._count.problems} problems · {c._count.participants} joined
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-rose-500 shrink-0"
                    onClick={() => deleteContest(c.id)}
                    aria-label={`Delete contest ${c.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "users" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Submissions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-2.5">
                      <Link href={`/u/${u.username}`} className="font-medium hover:text-primary">
                        @{u.username}
                      </Link>
                      {u.isDemo && <Badge variant="outline" className="ml-2 text-[10px]">Demo</Badge>}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={u.role === "ADMIN" ? "default" : "secondary"}>{u.role}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{u.contestRating}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{u._count.submissions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "reports" && (
        <Card>
          <CardHeader><CardTitle className="text-base">Moderation Queue</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {data.reports.length === 0 ? (
              <p className="text-sm text-muted-foreground">No content reports pending.</p>
            ) : (
              data.reports.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {r.targetType} reported by @{r.reporter.username} ({r.reason})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.discussion?.title || r.comment?.content?.slice(0, 100)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={r.status === "OPEN" ? "warning" : "secondary"}>{r.status}</Badge>
                    {r.status === "OPEN" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleReport(r.id, "DISMISSED", false)}>
                          Dismiss
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleReport(r.id, "ACTIONED", true)}>
                          Hide Content
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
