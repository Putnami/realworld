import { describe, expect, it } from "vitest";
import { avatar, DEFAULT_AVATAR, pageNumber } from "@/lib/format";
import { Checker } from "@/lib/validation";
import { AppError } from "@/lib/errors";
import { renderMarkdown } from "@/lib/markdown";

describe("avatar", () => {
  it("falls back to the default avatar for empty or unsafe values", () => {
    expect(avatar(null)).toBe(DEFAULT_AVATAR);
    expect(avatar("")).toBe(DEFAULT_AVATAR);
    expect(avatar("javascript:alert(1)")).toBe(DEFAULT_AVATAR);
    expect(avatar("data:text/html,<script>alert(1)</script>")).toBe(DEFAULT_AVATAR);
  });

  it("keeps http(s) URLs", () => {
    expect(avatar("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });
});

describe("pageNumber", () => {
  it("parses positive integers and defaults to 1", () => {
    expect(pageNumber("3")).toBe(3);
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber("-2")).toBe(1);
    expect(pageNumber("abc")).toBe(1);
  });
});

describe("Checker", () => {
  it("collects RealWorld validation errors", () => {
    const c = new Checker();
    c.required("title", "");
    const email = c.required("email", "not-an-email");
    c.email("email", email);
    try {
      c.done();
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(422);
      expect((err as AppError).errors).toEqual({ title: ["can't be blank"], email: ["is invalid"] });
    }
  });
});

describe("renderMarkdown", () => {
  it("renders markdown and strips scripts and event handlers", () => {
    const html = renderMarkdown('# Hi\n\n<script>alert(1)</script><img src=x onerror="alert(1)"><a href="javascript:alert(1)">x</a>');
    expect(html).toContain("<h1>Hi</h1>");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
  });
});
