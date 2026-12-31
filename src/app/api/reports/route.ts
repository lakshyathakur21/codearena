import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { reportInputSchema } from "@/lib/validators";
import { checkRateLimit } from "@/lib/rate-limit";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    const user = await requireApiUser();
    const limit = checkRateLimit(`report:${user.id}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError("Report rate limit exceeded", 429);
    }

    const body = await request.json();
    const data = reportInputSchema.parse(body);

    const report = await prisma.report.create({
      data: {
        reporterId: user.id,
        targetType: data.targetType,
        discussionId: data.targetType === "DISCUSSION" ? data.targetId : null,
        commentId: data.targetType === "COMMENT" ? data.targetId : null,
        reason: data.reason,
        details: data.details || null,
      },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
