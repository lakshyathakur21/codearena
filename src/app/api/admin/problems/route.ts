import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { problemInputSchema } from "@/lib/validators";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function GET() {
  try {
    await requireApiAdmin();
    const problems = await prisma.problem.findMany({
      orderBy: { number: "asc" },
      include: {
        topics: { select: { topic: { select: { id: true, name: true, slug: true } } } },
        _count: { select: { testCases: true, submissions: true } },
      },
    });
    return NextResponse.json({ problems });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await requireApiAdmin();

    const body = await request.json();
    const data = problemInputSchema.parse(body);

    const problem = await prisma.problem.create({
      data: {
        title: data.title,
        slug: data.slug,
        difficulty: data.difficulty,
        status: data.status,
        description: data.description,
        inputFormat: data.inputFormat,
        outputFormat: data.outputFormat,
        constraints: data.constraints,
        hints: data.hints,
        editorial: data.editorial ?? null,
        editorialAccess: data.editorialAccess,
        starterCode: data.starterCode,
        companyTags: data.companyTags,
        timeLimitMs: data.timeLimitMs,
        memoryLimitKb: data.memoryLimitKb,
        isFeatured: data.isFeatured,
        topics: {
          create: data.topicIds.map((topicId) => ({ topicId })),
        },
      },
      include: {
        topics: { select: { topic: { select: { id: true, slug: true, name: true } } } },
      },
    });

    return NextResponse.json({ problem }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
