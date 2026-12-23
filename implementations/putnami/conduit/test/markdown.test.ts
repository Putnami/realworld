import { expect, it } from 'bun:test';
import { slugify } from '../src/articles/slug';
import { renderMarkdown } from '../src/markdown';

it('renders Markdown and shows raw HTML as text', () => {
  expect(renderMarkdown('## Title')).toContain('<h2');
  const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  expect(html).not.toContain('<script');
  expect(html).not.toContain('<img');
});

it('drops javascript: links', () => {
  expect(renderMarkdown('[click](javascript:alert(1))')).not.toContain('href');
});

it('slugifies a title', () => {
  expect(slugify('How to train your Dragon!')).toBe('how-to-train-your-dragon');
  expect(slugify('Été à Paris')).toBe('ete-a-paris');
});
