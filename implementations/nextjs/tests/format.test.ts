import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, avatar, formatDate, pageNumber } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("format", () => {
  it("falls back to the default avatar", () => {
    expect(avatar(null)).toBe(DEFAULT_AVATAR);
    expect(avatar("  ")).toBe(DEFAULT_AVATAR);
    expect(avatar("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(DEFAULT_AVATAR).toContain("default-avatar.svg");
  });

  it("formats dates and page numbers", () => {
    expect(formatDate("2026-01-20T10:00:00.000Z")).toBe("January 20, 2026");
    expect(pageNumber("3")).toBe(3);
    expect(pageNumber("abc")).toBe(1);
    expect(pageNumber(undefined)).toBe(1);
  });
});

describe("password", () => {
  it("hashes and verifies", async () => {
    const hash = await hashPassword("password123");
    expect(hash).not.toContain("password123");
    expect(await verifyPassword("password123", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });
});
