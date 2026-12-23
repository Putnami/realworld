import { Marked } from 'marked';

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const SAFE_URL = /^(https?:|mailto:|\/|#|\.)/i;

const marked = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in an article is shown as text, never parsed: no script, iframe or event handler gets through.
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (!SAFE_URL.test(href.trim())) return text;
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${escapeHtml(href)}"${titleAttr} rel="nofollow noopener">${text}</a>`;
    },
    image({ href, title, text }) {
      if (!/^https?:/i.test(href.trim())) return escapeHtml(text);
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}"${titleAttr} />`;
    },
  },
});

/** Renders the Markdown of an article body to HTML that carries no script. */
export function renderMarkdown(source: string): string {
  return marked.parse(source, { async: false }) as string;
}
