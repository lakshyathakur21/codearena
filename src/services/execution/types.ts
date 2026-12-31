import type { ProgrammingLanguage, Verdict } from "@prisma/client";

export interface ExecutionRequest {
  language: ProgrammingLanguage;
  sourceCode: string;
  stdin: string;
  timeLimitMs: number;
  memoryLimitKb: number;
}

export interface ExecutionResult {
  status:
    | "OK"
    | "COMPILATION_ERROR"
    | "RUNTIME_ERROR"
    | "TIME_LIMIT_EXCEEDED"
    | "MEMORY_LIMIT_EXCEEDED"
    | "INTERNAL_ERROR";
  stdout: string;
  stderr: string;
  compileOutput: string;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
}

export interface SampleCaseResult {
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

export interface HiddenCaseSummary {
  index: number;
  type: "SAMPLE" | "HIDDEN" | "EDGE" | "LARGE";
  passed: boolean;
  verdict: Verdict;
  executionTimeMs: number | null;
  memoryUsageKb: number | null;
}

export interface CodeExecutor {
  readonly name: string;
  isConfigured(): boolean;
  execute(request: ExecutionRequest): Promise<ExecutionResult>;
}

/**
 * Normalizes stdout for fair judge comparison:
 * - Converts CRLF/CR to LF
 * - Strips trailing whitespace on each line
 * - Strips leading/trailing blank lines
 */
export function normalizeOutput(output: string): string {
  return output
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

export function judgeSingleOutput(
  exec: ExecutionResult,
  expectedOutput: string
): { verdict: Verdict; passed: boolean } {
  switch (exec.status) {
    case "COMPILATION_ERROR":
      return { verdict: "COMPILATION_ERROR", passed: false };
    case "TIME_LIMIT_EXCEEDED":
      return { verdict: "TIME_LIMIT_EXCEEDED", passed: false };
    case "MEMORY_LIMIT_EXCEEDED":
      return { verdict: "MEMORY_LIMIT_EXCEEDED", passed: false };
    case "RUNTIME_ERROR":
      return { verdict: "RUNTIME_ERROR", passed: false };
    case "INTERNAL_ERROR":
      return { verdict: "INTERNAL_ERROR", passed: false };
    case "OK": {
      const passed = normalizeOutput(exec.stdout) === normalizeOutput(expectedOutput);
      return { verdict: passed ? "ACCEPTED" : "WRONG_ANSWER", passed };
    }
    default:
      return { verdict: "INTERNAL_ERROR", passed: false };
  }
}
