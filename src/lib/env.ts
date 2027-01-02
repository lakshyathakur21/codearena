export interface EnvValidationReport {
  ok: boolean;
  missingRequired: string[];
  warnings: string[];
  executionProvider: "judge0" | "service";
  executionConfigured: boolean;
}

/**
 * Validates required server environment variables without printing secret values.
 */
export function validateServerEnv(): EnvValidationReport {
  const missingRequired: string[] = [];
  const warnings: string[] = [];

  if (!process.env.DATABASE_URL) {
    missingRequired.push("DATABASE_URL");
  }

  const provider =
    (process.env.EXECUTION_PROVIDER || "judge0").toLowerCase() === "service"
      ? "service"
      : "judge0";

  let executionConfigured = false;
  if (provider === "judge0") {
    const url = process.env.JUDGE0_API_URL || "";
    const key = process.env.JUDGE0_API_KEY || "";
    if (!url) {
      warnings.push("JUDGE0_API_URL is not set; code execution will return HTTP 503.");
    } else if (url.includes("rapidapi.com") && !key) {
      warnings.push("JUDGE0_API_KEY is required for RapidAPI Judge0 endpoints.");
    } else {
      executionConfigured = true;
    }
  } else {
    const url = process.env.EXECUTOR_SERVICE_URL || "";
    const token = process.env.EXECUTOR_SERVICE_TOKEN || "";
    if (!url || !token) {
      warnings.push(
        "EXECUTOR_SERVICE_URL and EXECUTOR_SERVICE_TOKEN are required when EXECUTION_PROVIDER=service."
      );
    } else {
      executionConfigured = true;
    }
  }

  if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_APP_URL) {
    warnings.push("NEXT_PUBLIC_APP_URL is not set; CSRF origin checks rely on Host header.");
  }

  if (
    Boolean(process.env.GOOGLE_CLIENT_ID) !== Boolean(process.env.GOOGLE_CLIENT_SECRET)
  ) {
    warnings.push("Both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set for Google OAuth.");
  }

  return {
    ok: missingRequired.length === 0,
    missingRequired,
    warnings,
    executionProvider: provider,
    executionConfigured,
  };
}
