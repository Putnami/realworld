import { Marked } from 'marked';

const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const SAFE_URL = /^(https?:|mailto:|\/|#|\.)/i;

const marked = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in an article is shown as text, never parsed: no script or event handler reaches the page.
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const label = this.parser.parseInline(tokens);
      if (!SAFE_URL.test(href)) return label;
      return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ''}>${label}</a>`;
    },
    image({ href, text }) {
      if (!SAFE_URL.test(href)) return escapeHtml(text);
      return `<img src="${escapeHtml(href)}" alt="${escapeHtml(text)}">`;
    },
  },
});

/** The HTML of an article body written in Markdown, with raw HTML escaped. */
export const renderMarkdown = (source: string): string => marked.parse(source, { async: false }) as string;
