import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

const actionSchema = z.object({
  status: z.enum(["REVIEWED", "DISMISSED", "ACTIONED"]),
  hideContent: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    const admin = await requireApiAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const data = actionSchema.parse(body);

    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) return jsonError("Report not found", 404);

    if (data.hideContent) {
      if (report.discussionId) {
        await prisma.discussion.update({
          where: { id: report.discussionId },
          data: { isHidden: true },
        });
      }
      if (report.commentId) {
        await prisma.comment.update({
          where: { id: report.commentId },
          data: { isHidden: true },
        });
      }
    }

    const updated = await prisma.report.update({
      where: { id },
      data: {
        status: data.status,
        reviewedById: admin.id,
      },
    });

    return NextResponse.json({ report: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
