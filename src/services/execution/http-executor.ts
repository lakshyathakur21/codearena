import type { CodeExecutor, ExecutionRequest, ExecutionResult } from "./types";

/**
 * Adapter for the standalone Docker-isolated CodeArena execution microservice
 * located in `services/executor/`.
 */
export class HttpSandboxExecutor implements CodeExecutor {
  readonly name = "service";

  private getConfig() {
    return {
      url: (process.env.EXECUTOR_SERVICE_URL || "").replace(/\/+$/, ""),
      token: process.env.EXECUTOR_SERVICE_TOKEN || "",
    };
  }

  isConfigured(): boolean {
    const { url, token } = this.getConfig();
    return Boolean(url && token);
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const { url, token } = this.getConfig();
    if (!this.isConfigured()) {
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr:
          "Isolated execution microservice is not configured. Set EXECUTOR_SERVICE_URL and EXECUTOR_SERVICE_TOKEN.",
        compileOutput: "",
        executionTimeMs: null,
        memoryUsageKb: null,
      };
    }

    const controller = new AbortController();
    const abortTimer = setTimeout(() => controller.abort(), 30_000);

    try {
      const res = await fetch(`${url}/execute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return {
          status: "INTERNAL_ERROR",
          stdout: "",
          stderr: `Executor service returned ${res.status}: ${text.slice(0, 300)}`,
          compileOutput: "",
          executionTimeMs: null,
          memoryUsageKb: null,
        };
      }

      const data = (await res.json()) as Partial<ExecutionResult>;
      return {
        status: data.status ?? "INTERNAL_ERROR",
        stdout: data.stdout ?? "",
        stderr: data.stderr ?? "",
        compileOutput: data.compileOutput ?? "",
        executionTimeMs: data.executionTimeMs ?? null,
        memoryUsageKb: data.memoryUsageKb ?? null,
      };
    } catch (error) {
      return {
        status: "INTERNAL_ERROR",
        stdout: "",
        stderr:
          error instanceof Error ? error.message : "Failed to reach executor microservice",
        compileOutput: "",
        executionTimeMs: null,
        memoryUsageKb: null,
      };
    } finally {
      clearTimeout(abortTimer);
    }
  }
}
