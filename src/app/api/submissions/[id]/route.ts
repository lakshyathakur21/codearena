import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { handleApiError, jsonError } from "@/lib/security";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;

    const submission = await prisma.submission.findUnique({
      where: { id },
      include: {
        problem: {
          select: {
            id: true,
            number: true,
            slug: true,
            title: true,
            difficulty: true,
          },
        },
      },
    });

    if (!submission) {
      return jsonError("Submission not found", 404);
    }

    if (submission.userId !== user.id && user.role !== "ADMIN") {
      return jsonError("Forbidden", 403);
    }

    return NextResponse.json({ submission });
  } catch (error) {
    return handleApiError(error);
  }
}
