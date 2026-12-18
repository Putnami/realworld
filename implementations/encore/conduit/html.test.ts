import { describe, expect, test } from "bun:test";
import { html, raw, renderMarkdown } from "./html";

describe("html", () => {
  test("escapes interpolated values but not nested templates", () => {
    const inner = html`<b>${"<i>"}</b>`;
    expect(html`<p title="${'"x"'}">${inner}${null}${["a", raw("<br>")]}</p>`.value).toBe(
      '<p title="&quot;x&quot;"><b>&lt;i&gt;</b>a<br></p>',
    );
  });
});

describe("renderMarkdown", () => {
  test("renders Markdown", () => {
    expect(renderMarkdown("## Title\n\n**bold**").value).toContain("<strong>bold</strong>");
  });

  test("shows raw HTML as text and drops unsafe URLs", () => {
    const out = renderMarkdown('Before <script>alert(1)</script> <img src=x onerror="alert(1)"> [x](javascript:alert(1))').value;
    expect(out).not.toContain("<script");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
    expect(out).toContain('<a href="#">x</a>');
  });
});
