import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { handleApiError, jsonError, verifySameOrigin } from "@/lib/security";

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonError("Invalid request origin", 403);
    }
    await destroySession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
