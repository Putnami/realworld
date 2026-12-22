import { Marked } from 'marked';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeUrl = (href: string) => (/^(https?:|mailto:|\/|#)/i.test(href.trim()) ? href : '#');

const markdown = new Marked({
  gfm: true,
  renderer: {
    // Raw HTML in an article is shown as text, never interpreted.
    html({ text }) {
      return escape(text);
    },
    link({ href, title, tokens }) {
      const label = this.parser.parseInline(tokens);
      return `<a href="${escape(safeUrl(href))}"${title ? ` title="${escape(title)}"` : ''} rel="nofollow noopener">${label}</a>`;
    },
    image({ href, title, text }) {
      return `<img src="${escape(safeUrl(href))}" alt="${escape(text)}"${title ? ` title="${escape(title)}"` : ''} />`;
    },
  },
});

/** Renders an article body to HTML on the server, with raw HTML escaped and unsafe URLs dropped. */
export const renderMarkdown = (source: string): string => markdown.parse(source, { async: false }) as string;
