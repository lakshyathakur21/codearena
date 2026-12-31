import { describe, expect, it } from "vitest";
import { judgeSingleOutput, normalizeOutput } from "@/services/execution/types";
import { mapJudge0Status } from "@/services/execution/judge0";

describe("execution evaluation helpers", () => {
  it("normalizes CRLF and trailing whitespace fairly", () => {
    expect(normalizeOutput("hello   \r\nworld\t\n\n")).toBe("hello\nworld");
  });

  it("maps Judge0 status IDs to platform execution statuses", () => {
    expect(mapJudge0Status(3)).toBe("OK");
    expect(mapJudge0Status(5)).toBe("TIME_LIMIT_EXCEEDED");
    expect(mapJudge0Status(6)).toBe("COMPILATION_ERROR");
    expect(mapJudge0Status(11)).toBe("RUNTIME_ERROR");
    expect(mapJudge0Status(13)).toBe("INTERNAL_ERROR");
  });

  it("judges accepted and wrong answer verdicts correctly", () => {
    const ok = judgeSingleOutput(
      {
        status: "OK",
        stdout: "0 1 \r\n",
        stderr: "",
        compileOutput: "",
        executionTimeMs: 12,
        memoryUsageKb: 3200,
      },
      "0 1"
    );
    expect(ok).toEqual({ verdict: "ACCEPTED", passed: true });

    const wa = judgeSingleOutput(
      {
        status: "OK",
        stdout: "1 2",
        stderr: "",
        compileOutput: "",
        executionTimeMs: 10,
        memoryUsageKb: 3200,
      },
      "0 1"
    );
    expect(wa).toEqual({ verdict: "WRONG_ANSWER", passed: false });
  });

  it("propagates compilation and timeout errors", () => {
    const ce = judgeSingleOutput(
      {
        status: "COMPILATION_ERROR",
        stdout: "",
        stderr: "",
        compileOutput: "syntax error",
        executionTimeMs: null,
        memoryUsageKb: null,
      },
      "42"
    );
    expect(ce).toEqual({ verdict: "COMPILATION_ERROR", passed: false });
  });
});
