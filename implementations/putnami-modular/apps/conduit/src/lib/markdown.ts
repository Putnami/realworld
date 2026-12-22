import { Marked } from 'marked';

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeUrl = (href: string) => (/^(https?:|mailto:|\/|#)/i.test(href.trim()) ? href : '#');

const markdown = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in an article is shown as text, never interpreted.
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const label = this.parser.parseInline(tokens);
      return `<a href="${escapeHtml(safeUrl(href))}"${title ? ` title="${escapeHtml(title)}"` : ''} rel="nofollow noopener">${label}</a>`;
    },
    image({ href, title, text }) {
      return `<img src="${escapeHtml(safeUrl(href))}" alt="${escapeHtml(text)}"${title ? ` title="${escapeHtml(title)}"` : ''} />`;
    },
  },
});

/** Renders an article body to HTML on the server, with raw HTML escaped and unsafe URLs dropped. */
export const renderMarkdown = (source: string): string => markdown.parse(source, { async: false }) as string;
