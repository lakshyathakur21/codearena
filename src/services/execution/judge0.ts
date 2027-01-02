import { LANGUAGE_MAP } from "@/lib/constants";
import type { CodeExecutor, ExecutionRequest, ExecutionResult } from "./types";

interface Judge0SubmissionResponse {
  token?: string;
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  time: string | null;
  memory: number | null;
  status: {
    id: number;
    description: string;
  };
}

function encodeB64(input: string): string {
  return Buffer.from(input, "utf8").toString("base64");
}

function decodeB64(input: string | null | undefined): string {
  if (!input) return "";
  try {
    return Buffer.from(input, "base64").toString("utf8");
  } catch {
    return input;
  }
}

export function mapJudge0Status(statusId: number): ExecutionResult["status"] {
  // Judge0 status IDs:
  // 1 = In Queue, 2 = Processing
  // 3 = Accepted (completed normally)
  // 4 = Wrong Answer (when expected_output passed)
  // 5 = Time Limit Exceeded
  // 6 = Compilation Error
  // 7..12 = Runtime Errors (SIGSEGV, SIGXFSZ, SIGFPE, SIGABRT, NZEC, Other)
  // 13 = Internal Error, 14 = Exec Format Error
  if (statusId === 3 || statusId === 4) return "OK";
  if (statusId === 5) return "TIME_LIMIT_EXCEEDED";
  if (statusId === 6) return "COMPILATION_ERROR";
  if (statusId >= 7 && statusId <= 12) return "RUNTIME_ERROR";
  return "INTERNAL_ERROR";
}

function isPendingJudge0Status(statusId: number): boolean {
  return statusId === 1 || statusId === 2;
}

function buildJudge0Headers(
  baseUrl: string,
  apiKey: string,
  apiHost: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const isRapidApi = baseUrl.includes("rapidapi.com");
  if (isRapidApi) {
    if (apiKey) headers["X-RapidAPI-Key"] = apiKey;
    if (apiHost) headers["X-RapidAPI-Host"] = apiHost;
  } else if (apiKey) {
    // Self-hosted Judge0 CE uses X-Auth-Token
    headers["X-Auth-Token"] = apiKey;
  }
  return headers;
}

function parseJudge0Result(data: Judge0SubmissionResponse): ExecutionResult {
  const statusId = data.status?.id ?? 13;
  const mappedStatus = mapJudge0Status(statusId);
  const timeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : null;
  const stderr = decodeB64(data.stderr) || decodeB64(data.message);
  const compileOutput = decodeB64(data.compile_output);

  const isOom =
    mappedStatus === "RUNTIME_ERROR" &&
    /out of memory|memory limit|cannot allocate/i.test(stderr);

  const finalStderr =
    statusId === 14 && !stderr
      ? "Executable format error reported by Judge0."
      : stderr;

  return {
    status: isOom ? "MEMORY_LIMIT_EXCEEDED" : mappedStatus,
    stdout: decodeB64(data.stdout),
    stderr: finalStderr,
    compileOutput,
    executionTimeMs: timeMs !== null && Number.isFinite(timeMs) ? timeMs : null,
    memoryUsageKb: typeof data.memory === "number" ? Math.round(data.memory) : null,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class Judge0Executor implements CodeExecutor {
  readonly name = "judge0";

  private getConfig() {
    const baseUrl = (process.env.JUDGE0_API_URL || "").replace(/\/+$/, "");
    const apiKey = process.env.JUDGE0_API_KEY || "";
    const apiHost = process.env.JUDGE0_API_HOST || "";
    return { baseUrl, apiKey, apiHost };
  }

  isConfigured(): boolean {
    const { baseUrl, apiKey } = this.getConfig();
    if (!baseUrl) return false;
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return false;
      }
    } catch {
      return false;
    }
    // RapidAPI endpoints require an API key; self-hosted Judge0 CE can run without one.
    if (baseUrl.includes("rapidapi.com") && !apiKey) {
      return false;
    }
    return true;
  }

  private async pollSubmission(
    baseUrl: string,
    token: string,
    headers: Record<string, string>,
    signal: AbortSignal
  ): Promise<Judge0SubmissionResponse> {
    const fields = "token,stdout,stderr,compile_output,message,time,memory,status";
    const maxAttempts = 20;
    let delayMs = 350;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await sleep(delayMs);
      const res = await fetch(
        `${baseUrl}/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=${fields}`,
        { method: "GET", headers, signal }
      );
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Judge0 polling failed (${res.status}): ${body.slice(0, 200)}`);
      }
      const data = (await res.json()) as Judge0SubmissionResponse;
      if (!isPendingJudge0Status(data.status?.id ?? 13)) {
        return data;
      }
      delayMs = Math.min(Math.round(delayMs * 1.25), 1500);
    }

    throw new Error("Judge0 submission polling timed out while waiting for result.");
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const { baseUrl, apiKey, apiHost } = this.getConfig();
    if (!this.isConfigured()) {
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr:
          "Judge0 API is not configured. Set JUDGE0_API_URL (and JUDGE0_API_KEY for RapidAPI) in your environment.",
        compileOutput: "",
        executionTimeMs: null,
        memoryUsageKb: null,
      };
    }

    const lang = LANGUAGE_MAP[request.language];
    if (!lang) {
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr: `Unsupported language: ${request.language}`,
        compileOutput: "",
        executionTimeMs: null,
        memoryUsageKb: null,
      };
    }

    const headers = buildJudge0Headers(baseUrl, apiKey, apiHost);
    const cpuTimeLimit = Math.min(Math.max(request.timeLimitMs / 1000, 0.5), 10);
    const memoryLimit = Math.min(Math.max(request.memoryLimitKb, 65536), 524288);
    const fields = "token,stdout,stderr,compile_output,message,time,memory,status";

    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 30_000);

    try {
      // Try synchronous wait=true fast path first; automatically fall back to polling if queued.
      const response = await fetch(
        `${baseUrl}/submissions?base64_encoded=true&wait=true&fields=${fields}`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            language_id: lang.judge0Id,
            source_code: encodeB64(request.sourceCode),
            stdin: encodeB64(request.stdin),
            cpu_time_limit: cpuTimeLimit,
            wall_time_limit: Math.min(cpuTimeLimit * 2.5, 20),
            memory_limit: memoryLimit,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        return {
          status: "INTERNAL_ERROR",
          stdout: "",
          stderr: `Judge0 request failed (${response.status}): ${errBody.slice(0, 300)}`,
          compileOutput: "",
          executionTimeMs: null,
          memoryUsageKb: null,
        };
      }

      let data = (await response.json()) as Judge0SubmissionResponse;

      if (data.token && isPendingJudge0Status(data.status?.id ?? 1)) {
        data = await this.pollSubmission(baseUrl, data.token, headers, controller.signal);
      }

      return parseJudge0Result(data);
    } catch (error) {
      const msg =
        error instanceof Error && error.name === "AbortError"
          ? "Code execution service request timed out."
          : error instanceof Error
          ? error.message
          : "Failed to contact Judge0 service";
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr: msg,
        compileOutput: "",
        executionTimeMs: null,
        memoryUsageKb: null,
      };
    } finally {
      clearTimeout(abortTimer);
    }
  }
}
