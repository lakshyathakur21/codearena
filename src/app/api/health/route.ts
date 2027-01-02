import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { validateServerEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const envReport = validateServerEnv();
  let database: "connected" | "disconnected" = "disconnected";

  if (process.env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = "connected";
    } catch {
      database = "disconnected";
    }
  }

  const healthy = envReport.ok && database === "connected";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      database,
      execution: {
        provider: envReport.executionProvider,
        configured: envReport.executionConfigured,
      },
      warnings: envReport.warnings,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 }
  );
}
