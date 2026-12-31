"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Code2, GitCompare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/primitives";
import { LANGUAGES, LANGUAGE_MAP, VERDICT_META } from "@/lib/constants";
import { formatMemory, formatRelativeDate, formatRuntime } from "@/lib/utils";
import type { ProgrammingLanguage, Verdict } from "@prisma/client";

interface SubmissionRow {
  id: string;
  language: ProgrammingLanguage;
  verdict: Verdict;
  passedCount: number;
  totalCount: number;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
  createdAt: string;
  problem: { id: string; number: number; slug: string; title: string };
}

interface SubmissionDetail extends SubmissionRow {
  sourceCode: string;
  errorMessage: string | null;
}

export default function SubmissionsPage() {
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [language, setLanguage] = useState("");
  const [verdict, setVerdict] = useState("");
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<SubmissionDetail | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareDocs, setCompareDocs] = useState<SubmissionDetail[] | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ pageSize: "30" });
    if (language) params.set("language", language);
    if (verdict) params.set("verdict", verdict);
    const res = await fetch(`/api/submissions?${params.toString()}`);
    const data = await res.json();
    setSubmissions(data.submissions || []);
    setLoading(false);
  }, [language, verdict]);

  useEffect(() => {
    load();
  }, [load]);

  async function openSubmission(id: string) {
    const res = await fetch(`/api/submissions/${id}`);
    const data = await res.json();
    if (res.ok && data.submission) {
      setSelected(data.submission);
    }
  }

  async function runCompare() {
    if (compareIds.length !== 2) return;
    const [a, b] = await Promise.all(
      compareIds.map((id) => fetch(`/api/submissions/${id}`).then((r) => r.json()))
    );
    if (a.submission && b.submission) {
      setCompareDocs([a.submission, b.submission]);
    }
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 2
        ? [...prev, id]
        : [prev[1], id]
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Submission History</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Filter attempts, inspect source code, or select two submissions to compare side by side.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
          >
            <option value="">All Languages</option>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>
          <select
            value={verdict}
            onChange={(e) => setVerdict(e.target.value)}
            className="h-9 rounded-lg border border-input bg-background px-3 text-xs"
          >
            <option value="">All Verdicts</option>
            {Object.entries(VERDICT_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          {compareIds.length === 2 && (
            <Button size="sm" onClick={runCompare}>
              <GitCompare className="h-3.5 w-3.5" /> Compare Selected
            </Button>
          )}
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Diff</th>
                <th className="px-4 py-3">Problem</th>
                <th className="px-4 py-3">Verdict</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3">Tests</th>
                <th className="px-4 py-3">Runtime</th>
                <th className="px-4 py-3">Memory</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr><td colSpan={9} className="p-4"><Skeleton className="h-16 w-full" /></td></tr>
              ) : submissions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">
                    No submissions match your filters.
                  </td>
                </tr>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(s.id)}
                        onChange={() => toggleCompare(s.id)}
                        aria-label={`Select submission ${s.id} to compare`}
                      />
                    </td>
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/problems/${s.problem.slug}`} className="hover:text-primary">
                        #{s.problem.number} {s.problem.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded border px-2 py-0.5 text-xs font-medium ${VERDICT_META[s.verdict].badgeClass}`}>
                        {VERDICT_META[s.verdict].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {LANGUAGE_MAP[s.language].label}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {s.passedCount}/{s.totalCount}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{formatRuntime(s.executionTimeMs)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{formatMemory(s.memoryUsageKb)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatRelativeDate(s.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => openSubmission(s.id)}>
                        <Code2 className="h-3.5 w-3.5" /> View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Single Submission Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold">{selected.problem.title}</h2>
                <p className="text-xs text-muted-foreground">
                  {LANGUAGE_MAP[selected.language].label} · {VERDICT_META[selected.verdict].label} ·{" "}
                  {selected.passedCount}/{selected.totalCount} passed
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelected(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            {selected.errorMessage && (
              <pre className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300 overflow-x-auto">
                {selected.errorMessage}
              </pre>
            )}
            <pre className="rounded-lg border border-border bg-background p-4 font-mono text-xs overflow-x-auto">
              {selected.sourceCode}
            </pre>
          </div>
        </div>
      )}

      {/* Side-by-side Compare Modal */}
      {compareDocs && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Compare Attempts</h2>
              <Button variant="ghost" size="icon" onClick={() => setCompareDocs(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {compareDocs.map((doc) => (
                <div key={doc.id} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{doc.problem.title}</span>
                    <span className={VERDICT_META[doc.verdict].textClass}>
                      {VERDICT_META[doc.verdict].label} · {formatRuntime(doc.executionTimeMs)}
                    </span>
                  </div>
                  <pre className="max-h-[60vh] overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs">
                    {doc.sourceCode}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
