import { Marked } from 'marked';

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const SAFE_URL = /^(https?:|mailto:|\/|#)/i;

/** Markdown to HTML on the server: raw HTML is escaped, and only http(s), mailto and relative links survive. */
const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, text }) {
      return SAFE_URL.test(href)
        ? `<a href="${escapeHtml(href)}" rel="nofollow noopener">${escapeHtml(text)}</a>`
        : escapeHtml(text);
    },
    image({ href, text }) {
      return SAFE_URL.test(href) ? `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}">` : escapeHtml(text);
    },
  },
});

export function renderMarkdown(source: string): string {
  return marked.parse(source, { async: false }) as string;
}
