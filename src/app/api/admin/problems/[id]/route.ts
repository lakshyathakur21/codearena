import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { problemInputSchema } from "@/lib/validators";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const problem = await prisma.problem.findUnique({
      where: { id },
      include: {
        topics: { select: { topicId: true } },
        testCases: { orderBy: [{ type: "asc" }, { order: "asc" }] },
      },
    });
    if (!problem) return jsonError("Problem not found", 404);
    return NextResponse.json({ problem });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await requireApiAdmin();
    const { id } = await context.params;
    const body = await request.json();
    const data = problemInputSchema.partial().parse(body);

    const problem = await prisma.$transaction(async (tx) => {
      if (data.topicIds) {
        await tx.problemTopic.deleteMany({ where: { problemId: id } });
      }
      return tx.problem.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.slug !== undefined ? { slug: data.slug } : {}),
          ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.inputFormat !== undefined ? { inputFormat: data.inputFormat } : {}),
          ...(data.outputFormat !== undefined ? { outputFormat: data.outputFormat } : {}),
          ...(data.constraints !== undefined ? { constraints: data.constraints } : {}),
          ...(data.hints !== undefined ? { hints: data.hints } : {}),
          ...(data.editorial !== undefined ? { editorial: data.editorial } : {}),
          ...(data.editorialAccess !== undefined ? { editorialAccess: data.editorialAccess } : {}),
          ...(data.starterCode !== undefined ? { starterCode: data.starterCode } : {}),
          ...(data.companyTags !== undefined ? { companyTags: data.companyTags } : {}),
          ...(data.timeLimitMs !== undefined ? { timeLimitMs: data.timeLimitMs } : {}),
          ...(data.memoryLimitKb !== undefined ? { memoryLimitKb: data.memoryLimitKb } : {}),
          ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
          ...(data.topicIds
            ? { topics: { create: data.topicIds.map((topicId) => ({ topicId })) } }
            : {}),
        },
      });
    });

    return NextResponse.json({ problem });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await requireApiAdmin();
    const { id } = await context.params;
    await prisma.problem.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
