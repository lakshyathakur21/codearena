import { describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitsForTests } from "@/lib/rate-limit";
import { safeExternalUrl } from "@/lib/utils";
import { registerSchema } from "@/lib/validators";
import { hashPassword, hashToken, verifyPassword } from "@/lib/auth";

describe("security & validation", () => {
  it("hashes and verifies passwords with bcrypt", async () => {
    const hash = await hashPassword("StrongPass1");
    expect(hash).not.toBe("StrongPass1");
    expect(await verifyPassword("StrongPass1", hash)).toBe(true);
    expect(await verifyPassword("WrongPass9", hash)).toBe(false);
  });

  it("produces deterministic SHA-256 token hashes", () => {
    const a = hashToken("sample-token");
    const b = hashToken("sample-token");
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
  });

  it("enforces sliding-window rate limits", () => {
    resetRateLimitsForTests();
    expect(checkRateLimit("k1", 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit("k1", 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit("k1", 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("blocks javascript: URLs in external links", () => {
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("https://github.com/example")).toBe("https://github.com/example");
  });

  it("validates registration payloads with Zod", () => {
    expect(
      registerSchema.safeParse({
        username: "valid_user",
        email: "user@example.com",
        password: "Password1",
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        username: "a",
        email: "bad-email",
        password: "short",
      }).success
    ).toBe(false);
  });
});
