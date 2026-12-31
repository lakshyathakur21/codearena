import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/auth";
import { contestInputSchema } from "@/lib/validators";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await requireApiAdmin();
    const body = await request.json();
    const data = contestInputSchema.parse(body);

    if (new Date(data.endTime) <= new Date(data.startTime)) {
      return jsonError("Contest end time must be after start time", 400);
    }

    const contest = await prisma.contest.create({
      data: {
        title: data.title,
        slug: data.slug,
        description: data.description,
        rules: data.rules,
        startTime: new Date(data.startTime),
        endTime: new Date(data.endTime),
        isPublished: data.isPublished,
        problems: {
          create: data.problems.map((p, idx) => ({
            problemId: p.problemId,
            label: p.label,
            points: p.points,
            order: p.order ?? idx,
          })),
        },
      },
    });

    return NextResponse.json({ contest }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
