import { LANGUAGE_MAP } from "@/lib/constants";
import type { CodeExecutor, ExecutionRequest, ExecutionResult } from "./types";

interface Judge0SubmissionResponse {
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

export class Judge0Executor implements CodeExecutor {
  readonly name = "judge0";

  private getConfig() {
    const baseUrl = (process.env.JUDGE0_API_URL || "").replace(/\/+$/, "");
    const apiKey = process.env.JUDGE0_API_KEY || "";
    const apiHost = process.env.JUDGE0_API_HOST || "";
    return { baseUrl, apiKey, apiHost };
  }

  isConfigured(): boolean {
    const { baseUrl } = this.getConfig();
    if (!baseUrl) return false;
    // RapidAPI endpoints require an API key; self-hosted Judge0 CE can run without one.
    if (baseUrl.includes("rapidapi.com") && !this.getConfig().apiKey) {
      return false;
    }
    return true;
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

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers["X-RapidAPI-Key"] = apiKey;
      headers["X-Auth-Token"] = apiKey;
    }
    if (apiHost) {
      headers["X-RapidAPI-Host"] = apiHost;
    }

    const cpuTimeLimit = Math.min(Math.max(request.timeLimitMs / 1000, 0.5), 10);
    const memoryLimit = Math.min(Math.max(request.memoryLimitKb, 65536), 524288);

    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch(
        `${baseUrl}/submissions?base64_encoded=true&wait=true&fields=stdout,stderr,compile_output,message,time,memory,status`,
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

      const data = (await response.json()) as Judge0SubmissionResponse;
      const mappedStatus = mapJudge0Status(data.status?.id ?? 13);
      const timeMs = data.time ? Math.round(parseFloat(data.time) * 1000) : null;
      const stderr = decodeB64(data.stderr) || decodeB64(data.message);
      const compileOutput = decodeB64(data.compile_output);

      // Detect OOM reported via stderr message
      const isOom =
        mappedStatus === "RUNTIME_ERROR" &&
        /out of memory|memory limit|cannot allocate/i.test(stderr);

      return {
        status: isOom ? "MEMORY_LIMIT_EXCEEDED" : mappedStatus,
        stdout: decodeB64(data.stdout),
        stderr,
        compileOutput,
        executionTimeMs: Number.isFinite(timeMs) ? timeMs : null,
        memoryUsageKb: typeof data.memory === "number" ? Math.round(data.memory) : null,
      };
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : "Failed to contact Judge0 service";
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
