import { HttpSandboxExecutor } from "./http-executor";
import { Judge0Executor } from "./judge0";
import type { CodeExecutor } from "./types";

export function getCodeExecutor(): CodeExecutor {
  const provider = (process.env.EXECUTION_PROVIDER || "judge0").toLowerCase();
  if (provider === "service") {
    return new HttpSandboxExecutor();
  }
  return new Judge0Executor();
}

export * from "./types";
