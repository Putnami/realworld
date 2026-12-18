// A tiny HTML template helper: interpolated values are escaped unless they are
// already Html (nested templates) or arrays of Html.
import { Marked } from "marked";

export class Html {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value;
  }
}

export function escape(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

type Value = Html | string | number | boolean | null | undefined | Value[];

function render(v: Value): string {
  if (v === null || v === undefined || v === false) return "";
  if (v instanceof Html) return v.value;
  if (Array.isArray(v)) return v.map(render).join("");
  return escape(String(v));
}

export function html(strings: TemplateStringsArray, ...values: Value[]): Html {
  let out = strings[0]!;
  for (let i = 0; i < values.length; i++) out += render(values[i]!) + strings[i + 1]!;
  return new Html(out);
}

export const raw = (s: string) => new Html(s);

const SAFE_URL = /^(https?:|mailto:|\/|#)/i;

// Markdown with raw HTML shown as text and only safe link and image URLs.
const markdown = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escape(text);
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const url = SAFE_URL.test(href) ? href : "#";
      return `<a href="${escape(url)}"${title ? ` title="${escape(title)}"` : ""}>${text}</a>`;
    },
    image({ href, text }) {
      return /^https?:/i.test(href) ? `<img src="${escape(href)}" alt="${escape(text)}">` : escape(text);
    },
  },
});

export function renderMarkdown(source: string): Html {
  return raw(markdown.parse(source, { async: false }) as string);
}
