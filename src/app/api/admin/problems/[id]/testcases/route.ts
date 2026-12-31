import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { testCaseInputSchema } from "@/lib/validators";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(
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
    const data = testCaseInputSchema.parse(body);

    const testCase = await prisma.testCase.create({
      data: {
        problemId: id,
        type: data.type,
        input: data.input,
        expectedOutput: data.expectedOutput,
        explanation: data.explanation ?? null,
        order: data.order,
        weight: data.weight,
      },
    });

    return NextResponse.json({ testCase }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await requireApiAdmin();
    const { searchParams } = new URL(request.url);
    const testCaseId = searchParams.get("testCaseId");
    if (!testCaseId) return jsonError("testCaseId query parameter is required", 400);

    await prisma.testCase.delete({ where: { id: testCaseId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
