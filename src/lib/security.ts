import { NextResponse } from "next/server";

/**
 * Verifies same-origin for mutating requests to mitigate CSRF attacks.
 */
export function verifySameOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser server/test calls without an Origin header.
    return true;
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) {
      return true;
    }
    if (appUrl && originUrl.origin === new URL(appUrl).origin) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name: string }).name === "ZodError"
  ) {
    return jsonError("Validation failed", 400, (error as { errors?: unknown }).errors);
  }

  if (error instanceof HttpError) {
    return jsonError(error.message, error.status, error.details);
  }

  // Handle Prisma known request errors cleanly
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code: unknown }).code === "string"
  ) {
    const code = (error as { code: string }).code;
    if (code === "P2002") {
      return jsonError("A record with this value already exists", 409);
    }
    if (code === "P2003") {
      return jsonError("Referenced record does not exist", 400);
    }
    if (code === "P2025") {
      return jsonError("Requested record was not found", 404);
    }
  }

  console.error("[API Error]", error);
  return jsonError("An unexpected server error occurred", 500);
}

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}
