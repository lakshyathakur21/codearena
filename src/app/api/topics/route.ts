import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/security";

export async function GET() {
  try {
    const topics = await prisma.topic.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            problems: {
              where: { problem: { status: "PUBLISHED" } },
            },
          },
        },
      },
    });

    return NextResponse.json({
      topics: topics.map((t) => ({
        id: t.id,
        slug: t.slug,
        name: t.name,
        description: t.description,
        problemCount: t._count.problems,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
