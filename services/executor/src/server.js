import express from "express";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";
import crypto from "crypto";

const app = express();
app.use(express.json({ limit: "256kb" }));

const PORT = Number(process.env.PORT || 4001);
const SERVICE_TOKEN = process.env.EXECUTOR_SERVICE_TOKEN || "";

const LANG_CONFIG = {
  PYTHON: {
    image: "python:3.12-alpine",
    filename: "solution.py",
    compileCmd: null,
    runCmd: ["python3", "-I", "/work/solution.py"],
  },
  JAVASCRIPT: {
    image: "node:22-alpine",
    filename: "solution.js",
    compileCmd: null,
    runCmd: ["node", "--max-old-space-size=128", "/work/solution.js"],
  },
  C: {
    image: "gcc:14-alpine",
    filename: "solution.c",
    compileCmd: ["gcc", "-O2", "-std=c17", "/work/solution.c", "-o", "/work/sol"],
    runCmd: ["/work/sol"],
  },
  CPP: {
    image: "gcc:14-alpine",
    filename: "solution.cpp",
    compileCmd: ["g++", "-O2", "-std=c++20", "/work/solution.cpp", "-o", "/work/sol"],
    runCmd: ["/work/sol"],
  },
  JAVA: {
    image: "eclipse-temurin:21-jdk-alpine",
    filename: "Main.java",
    compileCmd: ["javac", "/work/Main.java"],
    runCmd: ["java", "-Xmx192m", "-cp", "/work", "Main"],
  },
};

function authenticate(req, res, next) {
  if (!SERVICE_TOKEN) {
    return res.status(503).json({ error: "EXECUTOR_SERVICE_TOKEN is not configured" });
  }
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (
    token.length !== SERVICE_TOKEN.length ||
    !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(SERVICE_TOKEN))
  ) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

function runDocker(args, stdin, timeoutMs) {
  return new Promise((resolve) => {
    const start = Date.now();
    const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const MAX_BYTES = 128 * 1024;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      if (stdout.length < MAX_BYTES) stdout += chunk.toString("utf8").slice(0, MAX_BYTES - stdout.length);
    });
    child.stderr.on("data", (chunk) => {
      if (stderr.length < MAX_BYTES) stderr += chunk.toString("utf8").slice(0, MAX_BYTES - stderr.length);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        code,
        stdout,
        stderr,
        timedOut,
        durationMs: Date.now() - start,
      });
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({
        code: -1,
        stdout: "",
        stderr: err.message,
        timedOut: false,
        durationMs: Date.now() - start,
      });
    });

    if (stdin) {
      child.stdin.write(stdin);
    }
    child.stdin.end();
  });
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "codearena-executor" });
});

app.post("/execute", authenticate, async (req, res) => {
  const { language, sourceCode, stdin = "", timeLimitMs = 2000, memoryLimitKb = 262144 } = req.body || {};
  const config = LANG_CONFIG[language];
  if (!config) {
    return res.status(400).json({ error: `Unsupported language: ${language}` });
  }
  if (typeof sourceCode !== "string" || sourceCode.length === 0 || sourceCode.length > 100_000) {
    return res.status(400).json({ error: "Invalid sourceCode" });
  }

  const clampedTimeMs = Math.min(Math.max(Number(timeLimitMs) || 2000, 500), 10000);
  const clampedMemMb = Math.min(Math.max(Math.ceil((Number(memoryLimitKb) || 262144) / 1024), 64), 512);
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "ca-exec-"));
  const filePath = path.join(workDir, config.filename);

  try {
    await fs.writeFile(filePath, sourceCode, "utf8");
    const sandboxFlags = [
      "run",
      "--rm",
      "--network=none",
      "--cpus=1.0",
      `--memory=${clampedMemMb}m`,
      `--memory-swap=${clampedMemMb}m`,
      "--pids-limit=64",
      "--security-opt=no-new-privileges",
      "--cap-drop=ALL",
      "-i",
      "-v",
      `${workDir}:/work:rw`,
      "-w",
      "/work",
      config.image,
    ];

    if (config.compileCmd) {
      const compileResult = await runDocker([...sandboxFlags, ...config.compileCmd], "", 15000);
      if (compileResult.timedOut) {
        return res.json({
          status: "TIME_LIMIT_EXCEEDED",
          stdout: "",
          stderr: "Compilation timed out",
          compileOutput: compileResult.stderr,
          executionTimeMs: compileResult.durationMs,
          memoryUsageKb: null,
        });
      }
      if (compileResult.code !== 0) {
        return res.json({
          status: "COMPILATION_ERROR",
          stdout: compileResult.stdout,
          stderr: "",
          compileOutput: compileResult.stderr || "Compilation failed",
          executionTimeMs: compileResult.durationMs,
          memoryUsageKb: null,
        });
      }
    }

    const execResult = await runDocker([...sandboxFlags, ...config.runCmd], String(stdin), clampedTimeMs + 1000);
    if (execResult.timedOut) {
      return res.json({
        status: "TIME_LIMIT_EXCEEDED",
        stdout: execResult.stdout,
        stderr: "Time Limit Exceeded",
        compileOutput: "",
        executionTimeMs: clampedTimeMs,
        memoryUsageKb: null,
      });
    }
    if (execResult.code === 137) {
      return res.json({
        status: "MEMORY_LIMIT_EXCEEDED",
        stdout: execResult.stdout,
        stderr: "Process killed (likely out of memory)",
        compileOutput: "",
        executionTimeMs: execResult.durationMs,
        memoryUsageKb: clampedMemMb * 1024,
      });
    }
    if (execResult.code !== 0) {
      return res.json({
        status: "RUNTIME_ERROR",
        stdout: execResult.stdout,
        stderr: execResult.stderr || `Exited with status ${execResult.code}`,
        compileOutput: "",
        executionTimeMs: execResult.durationMs,
        memoryUsageKb: null,
      });
    }

    return res.json({
      status: "OK",
      stdout: execResult.stdout,
      stderr: execResult.stderr,
      compileOutput: "",
      executionTimeMs: execResult.durationMs,
      memoryUsageKb: null,
    });
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
});

app.listen(PORT, () => {
  console.log(`[codearena-executor] listening on port ${PORT}`);
});
