"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Lightbulb,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Textarea } from "@/components/ui/primitives";
import { MarkdownContent } from "@/components/markdown-content";
import {
  DEFAULT_STARTER_CODE,
  DIFFICULTY_META,
  LANGUAGES,
  LANGUAGE_MAP,
  VERDICT_META,
} from "@/lib/constants";
import { formatMemory, formatRelativeDate, formatRuntime } from "@/lib/utils";
import type { Difficulty, ProgrammingLanguage, Verdict } from "@prisma/client";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center bg-[#1e1e1e] text-xs text-slate-400">
      Loading Monaco Editor...
    </div>
  ),
});

export interface ProblemDetailData {
  id: string;
  number: number;
  slug: string;
  title: string;
  difficulty: Difficulty;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  hints: string[];
  starterCode: Record<ProgrammingLanguage, string>;
  companyTags: string[];
  timeLimitMs: number;
  memoryLimitKb: number;
  editorialAccess: "PUBLIC" | "AFTER_SOLVE" | "LOCKED";
  editorial: string | null;
  canViewEditorial: boolean;
  topics: { id: string; slug: string; name: string }[];
  sampleTestCases: {
    id: string;
    input: string;
    expectedOutput: string;
    explanation: string | null;
    order: number;
  }[];
  totalTestCaseCount: number;
  acceptanceRate: number;
  isSolved: boolean;
}

interface SampleResult {
  index: number;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  stderr: string;
  compileOutput: string;
  passed: boolean;
  verdict: Verdict;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
}

interface CaseSummary {
  index: number;
  type: "SAMPLE" | "HIDDEN" | "EDGE" | "LARGE";
  passed: boolean;
  verdict: Verdict;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
}

interface SubmissionHistoryRow {
  id: string;
  language: ProgrammingLanguage;
  verdict: Verdict;
  passedCount: number;
  totalCount: number;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
  createdAt: string;
}

interface DiscussionPreview {
  id: string;
  title: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  author: { username: string };
}

type LeftTab = "description" | "editorial" | "solutions" | "submissions" | "discussion";

export function ProblemWorkspace({
  problem,
  isAuthenticated,
  contestId,
}: {
  problem: ProblemDetailData;
  isAuthenticated: boolean;
  contestId?: string;
}) {
  const [leftTab, setLeftTab] = useState<LeftTab>("description");
  const [splitPct, setSplitPct] = useState(46);
  const draggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const [language, setLanguage] = useState<ProgrammingLanguage>("PYTHON");
  const [drafts, setDrafts] = useState<Record<ProgrammingLanguage, string>>(() => ({
    C: problem.starterCode?.C || DEFAULT_STARTER_CODE.C,
    CPP: problem.starterCode?.CPP || DEFAULT_STARTER_CODE.CPP,
    JAVA: problem.starterCode?.JAVA || DEFAULT_STARTER_CODE.JAVA,
    PYTHON: problem.starterCode?.PYTHON || DEFAULT_STARTER_CODE.PYTHON,
    JAVASCRIPT: problem.starterCode?.JAVASCRIPT || DEFAULT_STARTER_CODE.JAVASCRIPT,
  }));

  const [fontSize, setFontSize] = useState(14);
  const [editorTheme, setEditorTheme] = useState<"vs-dark" | "light">("vs-dark");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [consoleTab, setConsoleTab] = useState<"cases" | "custom" | "result">("cases");
  const [customInput, setCustomInput] = useState(problem.sampleTestCases[0]?.input || "");
  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);

  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runOutcome, setRunOutcome] = useState<{
    mode: "sample" | "custom" | "submit";
    verdict: Verdict;
    results?: SampleResult[];
    caseSummaries?: CaseSummary[];
    passedCount?: number;
    totalCount?: number;
    maxTimeMs?: number | null;
    maxMemoryKb?: number | null;
    errorMessage?: string | null;
  } | null>(null);

  const [revealedHints, setRevealedHints] = useState<number[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionHistoryRow[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionPreview[]>([]);
  const [solved, setSolved] = useState(problem.isSolved);

  // Restore saved drafts from localStorage without overwriting edits
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`codearena:draft:${problem.id}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<ProgrammingLanguage, string>>;
        setDrafts((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage access errors
    }
  }, [problem.id]);

  // Persist per-language drafts locally
  useEffect(() => {
    try {
      localStorage.setItem(`codearena:draft:${problem.id}`, JSON.stringify(drafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [problem.id, drafts]);

  // Load submissions/discussions when those tabs open
  useEffect(() => {
    if (leftTab === "submissions" && isAuthenticated) {
      fetch(`/api/submissions?problemId=${problem.id}&pageSize=15`)
        .then((r) => r.json())
        .then((d) => setSubmissions(d.submissions || []))
        .catch(() => {});
    }
    if (leftTab === "discussion") {
      fetch(`/api/discussions?problemId=${problem.id}`)
        .then((r) => r.json())
        .then((d) => setDiscussions(d.discussions || []))
        .catch(() => {});
    }
  }, [leftTab, isAuthenticated, problem.id]);

  // Horizontal resize handler
  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(28, Math.min(72, pct)));
    }
    function onUp() {
      draggingRef.current = false;
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const currentCode = drafts[language];

  const handleRun = useCallback(async () => {
    if (!isAuthenticated) {
      toast.error("Please sign in to run code");
      return;
    }
    setRunning(true);
    setConsoleTab("result");
    try {
      const res = await fetch("/api/submissions/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: problem.id,
          language,
          sourceCode: currentCode,
          contestId,
          ...(consoleTab === "custom" ? { customInput } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Execution failed");
        setRunOutcome({
          mode: "sample",
          verdict: "INTERNAL_ERROR",
          errorMessage: data.error || "Execution service unavailable",
        });
        return;
      }
      setRunOutcome({
        mode: data.mode,
        verdict: data.verdict,
        results: data.results,
        maxTimeMs: data.maxTimeMs,
        maxMemoryKb: data.maxMemoryKb,
        errorMessage: data.errorMessage,
      });
    } catch {
      toast.error("Network error while executing code");
    } finally {
      setRunning(false);
    }
  }, [isAuthenticated, problem.id, language, currentCode, contestId, consoleTab, customInput]);

  const handleSubmit = useCallback(async () => {
    if (!isAuthenticated) {
      toast.error("Please sign in to submit a solution");
      return;
    }
    setSubmitting(true);
    setConsoleTab("result");
    try {
      const res = await fetch("/api/submissions/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: problem.id,
          language,
          sourceCode: currentCode,
          contestId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Submission failed");
        setRunOutcome({
          mode: "submit",
          verdict: "INTERNAL_ERROR",
          errorMessage: data.error || "Submission could not be evaluated",
        });
        return;
      }

      const sub = data.submission;
      setRunOutcome({
        mode: "submit",
        verdict: sub.verdict,
        passedCount: sub.passedCount,
        totalCount: sub.totalCount,
        maxTimeMs: sub.executionTimeMs,
        maxMemoryKb: sub.memoryUsageKb,
        errorMessage: sub.errorMessage,
        caseSummaries: data.caseSummaries,
        results: data.samplePreview,
      });

      if (sub.verdict === "ACCEPTED") {
        setSolved(true);
        toast.success(
          sub.isFirstAccepted
            ? "Accepted! First solve bonus XP awarded."
            : "Accepted! All test cases passed."
        );
      } else {
        toast.error(VERDICT_META[sub.verdict as Verdict]?.label || sub.verdict);
      }

      if (Array.isArray(data.newlyUnlockedAchievements)) {
        for (const ach of data.newlyUnlockedAchievements) {
          toast.success(`Achievement Unlocked: ${ach.name} (+${ach.xpReward} XP)`);
        }
      }
    } catch {
      toast.error("Network error while submitting");
    } finally {
      setSubmitting(false);
    }
  }, [isAuthenticated, problem.id, language, currentCode, contestId]);

  // Keyboard shortcuts: Ctrl+Enter to run, Ctrl+Shift+Enter to submit
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          if (!submitting) handleSubmit();
        } else if (!running) {
          handleRun();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleRun, handleSubmit, running, submitting]);

  function handleReset() {
    const starter = problem.starterCode?.[language] || DEFAULT_STARTER_CODE[language];
    setDrafts((prev) => ({ ...prev, [language]: starter }));
    toast.info(`Reset ${LANGUAGE_MAP[language].label} code to starter template`);
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(currentCode);
    toast.success("Code copied to clipboard");
  }

  return (
    <div
      ref={containerRef}
      className={`flex flex-col lg:flex-row ${
        isFullscreen ? "fixed inset-0 z-50 bg-background" : "h-[calc(100vh-4rem)]"
      }`}
    >
      {/* LEFT PANE */}
      {!isFullscreen && (
        <div
          className="flex flex-col border-b border-border lg:border-b-0 lg:border-r lg:overflow-hidden"
          style={{ width: `100%` }}
          data-split-left
        >
          <style>{`@media (min-width: 1024px) { [data-split-left] { width: ${splitPct}% !important; } [data-split-right] { width: ${100 - splitPct}% !important; } }`}</style>

          {/* Left tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-border bg-card/50 px-3 py-2">
            {(
              [
                { id: "description", label: "Description" },
                { id: "editorial", label: "Editorial" },
                { id: "solutions", label: "Solutions" },
                { id: "submissions", label: "Submissions" },
                { id: "discussion", label: "Discussion" },
              ] as { id: LeftTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  leftTab === t.id
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Left content */}
          <div className="flex-1 overflow-y-auto p-5">
            {leftTab === "description" && (
              <div className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      #{problem.number}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-medium ${DIFFICULTY_META[problem.difficulty].badgeClass}`}
                    >
                      {DIFFICULTY_META[problem.difficulty].label}
                    </span>
                    {solved && (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Solved
                      </Badge>
                    )}
                    <span className="ml-auto text-xs text-muted-foreground">
                      Limit: {problem.timeLimitMs} ms · {formatMemory(problem.memoryLimitKb)}
                    </span>
                  </div>
                  <h1 className="mt-2 text-2xl font-bold tracking-tight">{problem.title}</h1>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {problem.topics.map((t) => (
                      <Badge key={t.id} variant="outline" className="text-[11px]">
                        {t.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                <MarkdownContent content={problem.description} />

                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 text-sm">
                  <div>
                    <h3 className="font-semibold mb-1">Input Format</h3>
                    <p className="text-muted-foreground whitespace-pre-wrap">{problem.inputFormat}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Output Format</h3>
                    <p className="text-muted-foreground whitespace-pre-wrap">{problem.outputFormat}</p>
                  </div>
                  <div>
                    <h3 className="font-semibold mb-1">Constraints</h3>
                    <pre className="font-mono text-xs text-muted-foreground whitespace-pre-wrap">
                      {problem.constraints}
                    </pre>
                  </div>
                </div>

                {/* Sample Examples */}
                <div className="space-y-4">
                  <h3 className="font-semibold">Examples</h3>
                  {problem.sampleTestCases.map((tc, i) => (
                    <div
                      key={tc.id}
                      className="rounded-xl border border-border bg-card p-4 space-y-2 text-sm"
                    >
                      <p className="font-mono text-xs font-semibold text-primary">
                        Example {i + 1}
                      </p>
                      <div>
                        <span className="text-xs text-muted-foreground">Input:</span>
                        <pre className="mt-1 rounded-lg bg-muted p-2.5 font-mono text-xs overflow-x-auto">
                          {tc.input}
                        </pre>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">Output:</span>
                        <pre className="mt-1 rounded-lg bg-muted p-2.5 font-mono text-xs overflow-x-auto">
                          {tc.expectedOutput}
                        </pre>
                      </div>
                      {tc.explanation && (
                        <p className="text-xs text-muted-foreground pt-1">
                          <strong className="text-foreground">Explanation:</strong> {tc.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {/* Hints */}
                {problem.hints?.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-semibold flex items-center gap-1.5">
                      <Lightbulb className="h-4 w-4 text-amber-500" /> Hints
                    </h3>
                    {problem.hints.map((hint, idx) => {
                      const shown = revealedHints.includes(idx);
                      return (
                        <div key={idx} className="rounded-lg border border-border p-3 text-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedHints((prev) =>
                                shown ? prev.filter((x) => x !== idx) : [...prev, idx]
                              )
                            }
                            className="font-medium text-xs text-primary hover:underline cursor-pointer"
                          >
                            {shown ? `Hide Hint ${idx + 1}` : `Reveal Hint ${idx + 1}`}
                          </button>
                          {shown && <p className="mt-2 text-muted-foreground">{hint}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {leftTab === "editorial" && (
              <div>
                {problem.canViewEditorial && problem.editorial ? (
                  <MarkdownContent content={problem.editorial} />
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-10 text-center">
                    <Lock className="mb-3 h-8 w-8 text-muted-foreground" />
                    <h3 className="font-semibold">Editorial Locked</h3>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      {problem.editorialAccess === "AFTER_SOLVE"
                        ? "Solve this problem first to unlock the official editorial and complexity breakdown."
                        : "The editorial for this problem is not currently available."}
                    </p>
                  </div>
                )}
              </div>
            )}

            {leftTab === "solutions" && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Browse community approaches and editorial walkthroughs in the Discussion tab.
                </p>
                <Button variant="outline" size="sm" onClick={() => setLeftTab("discussion")}>
                  Open Problem Discussions
                </Button>
              </div>
            )}

            {leftTab === "submissions" && (
              <div>
                {!isAuthenticated ? (
                  <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                    <Link href="/login" className="text-primary underline">
                      Sign in
                    </Link>{" "}
                    to view your submission history for this problem.
                  </div>
                ) : submissions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No submissions for this problem yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {submissions.map((s) => (
                      <Link
                        key={s.id}
                        href={`/submissions?highlight=${s.id}`}
                        className="flex items-center justify-between rounded-lg border border-border p-3 text-xs transition-colors hover:bg-muted/50"
                      >
                        <div className="space-y-1">
                          <span className={`font-semibold ${VERDICT_META[s.verdict].textClass}`}>
                            {VERDICT_META[s.verdict].label}
                          </span>
                          <p className="text-muted-foreground">
                            {LANGUAGE_MAP[s.language].label} · {s.passedCount}/{s.totalCount} tests
                          </p>
                        </div>
                        <div className="text-right text-muted-foreground">
                          <p>{formatRuntime(s.executionTimeMs)}</p>
                          <p>{formatRelativeDate(s.createdAt)}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {leftTab === "discussion" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Related Discussions</p>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/discuss">New Post</Link>
                  </Button>
                </div>
                {discussions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No discussions linked to this problem yet. Start the conversation!
                  </p>
                ) : (
                  discussions.map((d) => (
                    <Link
                      key={d.id}
                      href={`/discuss/${d.id}`}
                      className="block rounded-lg border border-border p-3.5 hover:border-primary/40 transition-colors"
                    >
                      <p className="font-medium text-sm">{d.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        by @{d.author.username} · {d.likeCount} likes · {d.commentCount} comments ·{" "}
                        {formatRelativeDate(d.createdAt)}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Draggable resizer */}
      {!isFullscreen && (
        <div
          onMouseDown={() => {
            draggingRef.current = true;
          }}
          className="hidden w-1.5 cursor-col-resize bg-border/60 transition-colors hover:bg-primary/60 lg:block"
          title="Drag to resize"
        />
      )}

      {/* RIGHT PANE: MONACO EDITOR + CONSOLE */}
      <div
        className="flex min-h-[540px] flex-1 flex-col lg:min-h-0"
        data-split-right
      >
        {/* Editor Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/60 px-3 py-2">
          <div className="flex items-center gap-2">
            <select
              aria-label="Programming language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as ProgrammingLanguage)}
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Editor theme"
              value={editorTheme}
              onChange={(e) => setEditorTheme(e.target.value as "vs-dark" | "light")}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="vs-dark">Dark</option>
              <option value="light">Light</option>
            </select>

            <select
              aria-label="Font size"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
            >
              {[12, 13, 14, 15, 16, 18].map((s) => (
                <option key={s} value={s}>
                  {s}px
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleCopy} title="Copy code">
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleReset} title="Reset starter code">
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? "Exit fullscreen" : "Fullscreen editor"}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRun}
              disabled={running || submitting}
              title="Run against sample tests (Ctrl+Enter)"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run
            </Button>
            <Button
              variant="success"
              size="sm"
              onClick={handleSubmit}
              disabled={running || submitting}
              title="Submit solution against all hidden tests (Ctrl+Shift+Enter)"
            >
              {submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Submit
            </Button>
          </div>
        </div>

        {/* Monaco Editor */}
        <div className="min-h-[280px] flex-1">
          <MonacoEditor
            height="100%"
            language={LANGUAGE_MAP[language].monacoId}
            theme={editorTheme}
            value={currentCode}
            onChange={(val) =>
              setDrafts((prev) => ({ ...prev, [language]: val ?? "" }))
            }
            options={{
              fontSize,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: language === "PYTHON" ? 4 : 2,
              wordWrap: "on",
              formatOnPaste: true,
              suggestOnTriggerCharacters: true,
              fontFamily: "var(--font-jetbrains-mono), Consolas, monospace",
              padding: { top: 12 },
            }}
          />
        </div>

        {/* Bottom Test Case / Result Console */}
        <div className="h-56 overflow-y-auto border-t border-border bg-card/80">
          <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
            <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
            <button
              type="button"
              onClick={() => setConsoleTab("cases")}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                consoleTab === "cases" ? "bg-muted text-foreground" : "text-muted-foreground"
              }`}
            >
              Sample Cases ({problem.sampleTestCases.length})
            </button>
            <button
              type="button"
              onClick={() => setConsoleTab("custom")}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                consoleTab === "custom" ? "bg-muted text-foreground" : "text-muted-foreground"
              }`}
            >
              Custom Input
            </button>
            <button
              type="button"
              onClick={() => setConsoleTab("result")}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                consoleTab === "result" ? "bg-muted text-foreground" : "text-muted-foreground"
              }`}
            >
              Output & Verdict
            </button>
            <span className="ml-auto text-[11px] text-muted-foreground">
              Total hidden + sample tests: {problem.totalTestCaseCount}
            </span>
          </div>

          <div className="p-3 text-xs">
            {consoleTab === "cases" && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  {problem.sampleTestCases.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedSampleIdx(idx)}
                      className={`rounded border px-2.5 py-1 cursor-pointer ${
                        selectedSampleIdx === idx
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground"
                      }`}
                    >
                      Case {idx + 1}
                    </button>
                  ))}
                </div>
                {problem.sampleTestCases[selectedSampleIdx] ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-muted-foreground">Input</p>
                      <pre className="rounded bg-muted p-2 font-mono overflow-x-auto">
                        {problem.sampleTestCases[selectedSampleIdx].input}
                      </pre>
                    </div>
                    <div>
                      <p className="mb-1 text-muted-foreground">Expected Output</p>
                      <pre className="rounded bg-muted p-2 font-mono overflow-x-auto">
                        {problem.sampleTestCases[selectedSampleIdx].expectedOutput}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">No sample cases configured.</p>
                )}
              </div>
            )}

            {consoleTab === "custom" && (
              <div className="space-y-2">
                <p className="text-muted-foreground">
                  Standard input passed when you click Run:
                </p>
                <Textarea
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="font-mono text-xs min-h-[110px]"
                  placeholder="Enter stdin here..."
                />
              </div>
            )}

            {consoleTab === "result" && (
              <div className="space-y-3">
                {running || submitting ? (
                  <div className="flex items-center gap-2 py-6 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span>
                      {submitting
                        ? "Evaluating against all private test cases in isolated sandbox..."
                        : "Running sample cases in isolated sandbox..."}
                    </span>
                  </div>
                ) : !runOutcome ? (
                  <p className="py-4 text-muted-foreground">
                    Click <strong>Run</strong> to test sample cases or <strong>Submit</strong> to
                    grade against all hidden test cases.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold ${
                          VERDICT_META[runOutcome.verdict]?.badgeClass
                        }`}
                      >
                        {runOutcome.verdict === "ACCEPTED" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {VERDICT_META[runOutcome.verdict]?.label || runOutcome.verdict}
                      </span>
                      {runOutcome.totalCount !== undefined && (
                        <span className="font-mono">
                          {runOutcome.passedCount}/{runOutcome.totalCount} passed
                        </span>
                      )}
                      <span className="text-muted-foreground">
                        Time: {formatRuntime(runOutcome.maxTimeMs)}
                      </span>
                      <span className="text-muted-foreground">
                        Memory: {formatMemory(runOutcome.maxMemoryKb)}
                      </span>
                    </div>

                    {runOutcome.errorMessage && (
                      <pre className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5 font-mono text-rose-300 overflow-x-auto whitespace-pre-wrap">
                        {runOutcome.errorMessage}
                      </pre>
                    )}

                    {runOutcome.caseSummaries && (
                      <div className="flex flex-wrap gap-1.5">
                        {runOutcome.caseSummaries.map((cs) => (
                          <span
                            key={cs.index}
                            className={`rounded border px-2 py-0.5 font-mono ${
                              cs.passed
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                : "border-rose-500/30 bg-rose-500/10 text-rose-400"
                            }`}
                          >
                            #{cs.index} {cs.type === "SAMPLE" ? "Sample" : "Hidden"}{" "}
                            {cs.passed ? "PASS" : VERDICT_META[cs.verdict]?.shortLabel}
                          </span>
                        ))}
                      </div>
                    )}

                    {runOutcome.results && runOutcome.results.length > 0 && (
                      <div className="space-y-2">
                        {runOutcome.results.map((r) => (
                          <div
                            key={r.index}
                            className="rounded-lg border border-border bg-muted/40 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">
                                {runOutcome.mode === "custom" ? "Custom Output" : `Sample #${r.index}`}
                              </span>
                              <span className={VERDICT_META[r.verdict].textClass}>
                                {VERDICT_META[r.verdict].label}
                              </span>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <p className="text-muted-foreground">Actual Output</p>
                                <pre className="mt-0.5 rounded bg-background p-1.5 font-mono overflow-x-auto">
                                  {r.actualOutput || "(empty)"}
                                </pre>
                              </div>
                              {runOutcome.mode !== "custom" && (
                                <div>
                                  <p className="text-muted-foreground">Expected Output</p>
                                  <pre className="mt-0.5 rounded bg-background p-1.5 font-mono overflow-x-auto">
                                    {r.expectedOutput}
                                  </pre>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
