"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, Input, Skeleton } from "@/components/ui/primitives";
import { DIFFICULTY_META } from "@/lib/constants";
import type { Difficulty } from "@prisma/client";

interface TopicItem {
  id: string;
  slug: string;
  name: string;
  problemCount: number;
}

interface ProblemItem {
  id: string;
  number: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  topics: { id: string; slug: string; name: string }[];
  companyTags: string[];
  acceptanceRate: number;
  totalSubmissions: number;
  userStatus: "SOLVED" | "ATTEMPTED" | "UNSOLVED";
}

function ProblemsContent() {
  const sp = useSearchParams();
  const [search, setSearch] = useState(sp.get("search") || "");
  const [difficulty, setDifficulty] = useState(sp.get("difficulty") || "ALL");
  const [topic, setTopic] = useState(sp.get("topic") || "");
  const [status, setStatus] = useState("ALL");
  const [minAcceptance, setMinAcceptance] = useState("");
  const [sort, setSort] = useState("number_asc");
  const [page, setPage] = useState(1);

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/topics")
      .then((r) => r.json())
      .then((d) => setTopics(d.topics || []))
      .catch(() => {});
  }, []);

  const fetchProblems = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (difficulty !== "ALL") params.set("difficulty", difficulty);
    if (topic) params.set("topic", topic);
    if (status !== "ALL") params.set("status", status);
    if (minAcceptance) params.set("minAcceptance", minAcceptance);
    params.set("sort", sort);
    params.set("page", String(page));
    params.set("pageSize", "15");

    try {
      const res = await fetch(`/api/problems?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load problems");
      setProblems(data.problems || []);
      setTotalCount(data.pagination?.totalCount ?? 0);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load problems");
    } finally {
      setLoading(false);
    }
  }, [search, difficulty, topic, status, minAcceptance, sort, page]);

  useEffect(() => {
    const timer = setTimeout(fetchProblems, 200);
    return () => clearTimeout(timer);
  }, [fetchProblems]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Problem Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {totalCount} curated coding challenges across core algorithms and data structures.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-6">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search title or topic..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => {
                setDifficulty(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">All Difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>

            <select
              aria-label="Filter by topic"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="">All Topics</option>
              {topics.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name} ({t.problemCount})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="ALL">Any Status</option>
              <option value="SOLVED">Solved</option>
              <option value="ATTEMPTED">Attempted</option>
              <option value="UNSOLVED">Unsolved</option>
            </select>

            <select
              aria-label="Sort problems"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="number_asc">Number (Asc)</option>
              <option value="number_desc">Number (Desc)</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="difficulty_asc">Difficulty (Easy→Hard)</option>
              <option value="difficulty_desc">Difficulty (Hard→Easy)</option>
              <option value="acceptance_desc">Acceptance (High→Low)</option>
              <option value="acceptance_asc">Acceptance (Low→High)</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Min Acceptance %:</span>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="0"
                value={minAcceptance}
                onChange={(e) => {
                  setMinAcceptance(e.target.value);
                  setPage(1);
                }}
                className="h-7 w-16 rounded border border-input bg-background px-2 text-xs text-foreground"
              />
            </div>
            {(search || difficulty !== "ALL" || topic || status !== "ALL" || minAcceptance) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDifficulty("ALL");
                  setTopic("");
                  setStatus("ALL");
                  setMinAcceptance("");
                  setPage(1);
                }}
                className="text-primary hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">#</th>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Topics</th>
                <th className="px-4 py-3 font-medium">Difficulty</th>
                <th className="px-4 py-3 font-medium text-right">Acceptance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-rose-500">
                    {error}
                  </td>
                </tr>
              ) : problems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    No matching problems found. Try adjusting your filters.
                  </td>
                </tr>
              ) : (
                problems.map((p) => (
                  <tr
                    key={p.id}
                    className="transition-colors hover:bg-muted/40"
                  >
                    <td className="px-4 py-3.5">
                      {p.userStatus === "SOLVED" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Solved" />
                      ) : p.userStatus === "ATTEMPTED" ? (
                        <Clock className="h-4 w-4 text-amber-500" aria-label="Attempted" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground/40" aria-label="Unsolved" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                      {p.number}
                    </td>
                    <td className="px-4 py-3.5 font-medium">
                      <Link
                        href={`/problems/${p.slug}`}
                        className="hover:text-primary transition-colors"
                      >
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {p.topics.slice(0, 3).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setTopic(t.slug);
                              setPage(1);
                            }}
                            className="cursor-pointer"
                          >
                            <Badge variant="outline" className="text-[11px] hover:border-primary/50">
                              {t.name}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-medium ${DIFFICULTY_META[p.difficulty].badgeClass}`}
                      >
                        {DIFFICULTY_META[p.difficulty].label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-muted-foreground">
                      {p.totalSubmissions > 0 ? `${p.acceptanceRate.toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <p className="text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProblemsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl p-8 text-sm text-muted-foreground">Loading problems...</div>}>
      <ProblemsContent />
    </Suspense>
  );
}
