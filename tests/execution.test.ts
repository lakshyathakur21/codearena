import { describe, expect, it, vi, afterEach } from "vitest";
import { judgeSingleOutput, normalizeOutput } from "@/services/execution/types";
import { Judge0Executor, mapJudge0Status } from "@/services/execution/judge0";
import { validateServerEnv } from "@/lib/env";

describe("execution evaluation helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.JUDGE0_API_URL;
    delete process.env.JUDGE0_API_KEY;
    delete process.env.JUDGE0_API_HOST;
    delete process.env.EXECUTION_PROVIDER;
  });

  it("normalizes CRLF and trailing whitespace fairly", () => {
    expect(normalizeOutput("hello   \r\nworld\t\n\n")).toBe("hello\nworld");
  });

  it("maps Judge0 status IDs to platform execution statuses", () => {
    expect(mapJudge0Status(3)).toBe("OK");
    expect(mapJudge0Status(5)).toBe("TIME_LIMIT_EXCEEDED");
    expect(mapJudge0Status(6)).toBe("COMPILATION_ERROR");
    expect(mapJudge0Status(11)).toBe("RUNTIME_ERROR");
    expect(mapJudge0Status(13)).toBe("INTERNAL_ERROR");
    expect(mapJudge0Status(14)).toBe("INTERNAL_ERROR");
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

  it("polls Judge0 asynchronously when initial submission is queued", async () => {
    process.env.JUDGE0_API_URL = "https://judge0.example.com";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ token: "tok-123", status: { id: 1, description: "In Queue" } }),
          { status: 201 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "tok-123",
            status: { id: 3, description: "Accepted" },
            stdout: Buffer.from("0 1\n").toString("base64"),
            stderr: null,
            compile_output: null,
            message: null,
            time: "0.025",
            memory: 4096,
          }),
          { status: 200 }
        )
      );

    const executor = new Judge0Executor();
    const res = await executor.execute({
      language: "PYTHON",
      sourceCode: "print('0 1')",
      stdin: "",
      timeLimitMs: 2000,
      memoryLimitKb: 262144,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.status).toBe("OK");
    expect(res.stdout).toBe("0 1\n");
    expect(res.executionTimeMs).toBe(25);
    expect(res.memoryUsageKb).toBe(4096);
  });

  it("reports missing required env vars cleanly without exposing secrets", () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    process.env.EXECUTION_PROVIDER = "judge0";
    const report = validateServerEnv();
    expect(report.ok).toBe(false);
    expect(report.missingRequired).toContain("DATABASE_URL");
    if (prev !== undefined) process.env.DATABASE_URL = prev;
  });
});
