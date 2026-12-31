import type { ProgrammingLanguage, TestCaseType, Verdict } from "@prisma/client";
import {
  getCodeExecutor,
  judgeSingleOutput,
  type HiddenCaseSummary,
  type SampleCaseResult,
} from "./execution";

export interface EvaluatableTestCase {
  id: string;
  type: TestCaseType;
  input: string;
  expectedOutput: string;
  explanation?: string | null;
  order: number;
}

export interface RunEvaluationResult {
  verdict: Verdict;
  results: SampleCaseResult[];
  maxTimeMs: number | null;
  maxMemoryKb: number | null;
  errorMessage: string | null;
}

export interface SubmitEvaluationResult {
  verdict: Verdict;
  passedCount: number;
  totalCount: number;
  maxTimeMs: number | null;
  maxMemoryKb: number | null;
  errorMessage: string | null;
  // Hidden test case inputs & expected outputs are NEVER included.
  caseSummaries: HiddenCaseSummary[];
  // Sample failure details are safe to reveal for debugging.
  samplePreview?: SampleCaseResult[];
}

export async function evaluateSampleRun(params: {
  language: ProgrammingLanguage;
  sourceCode: string;
  timeLimitMs: number;
  memoryLimitKb: number;
  testCases: EvaluatableTestCase[];
  customInput?: string;
}): Promise<RunEvaluationResult> {
  const executor = getCodeExecutor();

  if (params.customInput !== undefined) {
    const exec = await executor.execute({
      language: params.language,
      sourceCode: params.sourceCode,
      stdin: params.customInput,
      timeLimitMs: params.timeLimitMs,
      memoryLimitKb: params.memoryLimitKb,
    });

    const verdict: Verdict =
      exec.status === "OK"
        ? "ACCEPTED"
        : (exec.status as Verdict);

    return {
      verdict,
      maxTimeMs: exec.executionTimeMs,
      maxMemoryKb: exec.memoryUsageKb,
      errorMessage: exec.compileOutput || exec.stderr || null,
      results: [
        {
          index: 1,
          input: params.customInput,
          expectedOutput: "",
          actualOutput: exec.stdout,
          stderr: exec.stderr,
          compileOutput: exec.compileOutput,
          passed: exec.status === "OK",
          verdict,
          executionTimeMs: exec.executionTimeMs,
          memoryUsageKb: exec.memoryUsageKb,
        },
      ],
    };
  }

  const results: SampleCaseResult[] = [];
  let maxTimeMs: number | null = null;
  let maxMemoryKb: number | null = null;
  let overallVerdict: Verdict = "ACCEPTED";
  let errorMessage: string | null = null;

  for (let i = 0; i < params.testCases.length; i++) {
    const tc = params.testCases[i];
    const exec = await executor.execute({
      language: params.language,
      sourceCode: params.sourceCode,
      stdin: tc.input,
      timeLimitMs: params.timeLimitMs,
      memoryLimitKb: params.memoryLimitKb,
    });

    const judged = judgeSingleOutput(exec, tc.expectedOutput);
    if (exec.executionTimeMs !== null) {
      maxTimeMs = maxTimeMs === null ? exec.executionTimeMs : Math.max(maxTimeMs, exec.executionTimeMs);
    }
    if (exec.memoryUsageKb !== null) {
      maxMemoryKb = maxMemoryKb === null ? exec.memoryUsageKb : Math.max(maxMemoryKb, exec.memoryUsageKb);
    }

    if (!judged.passed && overallVerdict === "ACCEPTED") {
      overallVerdict = judged.verdict;
      errorMessage = exec.compileOutput || exec.stderr || null;
    }

    results.push({
      index: i + 1,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: exec.stdout,
      stderr: exec.stderr,
      compileOutput: exec.compileOutput,
      passed: judged.passed,
      verdict: judged.verdict,
      executionTimeMs: exec.executionTimeMs,
      memoryUsageKb: exec.memoryUsageKb,
    });

    if (judged.verdict === "COMPILATION_ERROR" || judged.verdict === "INTERNAL_ERROR") {
      break;
    }
  }

  return {
    verdict: overallVerdict,
    results,
    maxTimeMs,
    maxMemoryKb,
    errorMessage,
  };
}

export async function evaluateFullSubmission(params: {
  language: ProgrammingLanguage;
  sourceCode: string;
  timeLimitMs: number;
  memoryLimitKb: number;
  testCases: EvaluatableTestCase[];
}): Promise<SubmitEvaluationResult> {
  const executor = getCodeExecutor();
  const caseSummaries: HiddenCaseSummary[] = [];
  const samplePreview: SampleCaseResult[] = [];

  let passedCount = 0;
  let maxTimeMs: number | null = null;
  let maxMemoryKb: number | null = null;
  let finalVerdict: Verdict = "ACCEPTED";
  let errorMessage: string | null = null;

  for (let i = 0; i < params.testCases.length; i++) {
    const tc = params.testCases[i];
    const exec = await executor.execute({
      language: params.language,
      sourceCode: params.sourceCode,
      stdin: tc.input,
      timeLimitMs: params.timeLimitMs,
      memoryLimitKb: params.memoryLimitKb,
    });

    const judged = judgeSingleOutput(exec, tc.expectedOutput);
    if (exec.executionTimeMs !== null) {
      maxTimeMs = maxTimeMs === null ? exec.executionTimeMs : Math.max(maxTimeMs, exec.executionTimeMs);
    }
    if (exec.memoryUsageKb !== null) {
      maxMemoryKb = maxMemoryKb === null ? exec.memoryUsageKb : Math.max(maxMemoryKb, exec.memoryUsageKb);
    }

    if (judged.passed) {
      passedCount++;
    } else if (finalVerdict === "ACCEPTED") {
      finalVerdict = judged.verdict;
      if (exec.compileOutput) {
        errorMessage = exec.compileOutput;
      } else if (exec.stderr) {
        errorMessage = exec.stderr;
      } else if (tc.type === "SAMPLE") {
        errorMessage = `Failed on sample test case #${i + 1}.`;
      } else {
        errorMessage = `Failed on hidden test case #${i + 1} (${tc.type.toLowerCase()}).`;
      }
    }

    caseSummaries.push({
      index: i + 1,
      type: tc.type,
      passed: judged.passed,
      verdict: judged.verdict,
      executionTimeMs: exec.executionTimeMs,
      memoryUsageKb: exec.memoryUsageKb,
    });

    // Only sample test case inputs/outputs are ever returned to the client.
    if (tc.type === "SAMPLE") {
      samplePreview.push({
        index: i + 1,
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        actualOutput: exec.stdout,
        stderr: exec.stderr,
        compileOutput: exec.compileOutput,
        passed: judged.passed,
        verdict: judged.verdict,
        executionTimeMs: exec.executionTimeMs,
        memoryUsageKb: exec.memoryUsageKb,
      });
    }

    if (judged.verdict === "COMPILATION_ERROR" || judged.verdict === "INTERNAL_ERROR") {
      break;
    }
  }

  return {
    verdict: finalVerdict,
    passedCount,
    totalCount: params.testCases.length,
    maxTimeMs,
    maxMemoryKb,
    errorMessage,
    caseSummaries,
    samplePreview,
  };
}
