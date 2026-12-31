import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError } from "@/lib/security";
import { normalizeDateUtc } from "@/services/scoring";

export async function GET(request: NextRequest) {
  try {
    const user = await requireApiUser();
    const days = Math.min(365, Math.max(7, Number(request.nextUrl.searchParams.get("days")) || 7));

    const end = normalizeDateUtc(new Date());
    const start = new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

    const rows = await prisma.userActivity.findMany({
      where: {
        userId: user.id,
        date: { gte: start, lte: end },
      },
      orderBy: { date: "asc" },
    });

    const rowMap = new Map(
      rows.map((r) => [r.date.toISOString().slice(0, 10), r])
    );

    const series = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const rec = rowMap.get(key);
      series.push({
        date: key,
        label: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
        submissions: rec?.submissionsCount ?? 0,
        accepted: rec?.acceptedCount ?? 0,
      });
    }

    return NextResponse.json({ activity: series });
  } catch (error) {
    return handleApiError(error);
  }
}
