import { marked } from 'marked';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Renders an article body: raw HTML is escaped first, so the Markdown can only produce Markdown's own tags. */
export function renderMarkdown(source: string): string {
  const escaped = source.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);
  const html = marked.parse(escaped, { async: false, gfm: true });
  // Links from Markdown keep http(s), mailto and relative targets only.
  return html.replace(/href="(?!https?:|mailto:|\/|#)[^"]*"/gi, 'href="#"');
}
