import { expect, it } from 'bun:test';
import { renderMarkdown } from '../src/lib/markdown';
import { avatar, DEFAULT_AVATAR } from '../src/ui/format';

it('renders markdown and escapes raw HTML', () => {
  const html = renderMarkdown('# Title\n\nBefore <script>alert(1)</script> <img src=x onerror="alert(1)"> after');
  expect(html).toContain('<h1>Title</h1>');
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('<img');
  expect(html).toContain('&lt;script&gt;');
});

it('drops javascript links', () => {
  expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('href');
  expect(renderMarkdown('[x](https://example.com)')).toContain('href="https://example.com"');
});

it('falls back to the default avatar for a missing or unsafe image', () => {
  expect(avatar(null)).toBe(DEFAULT_AVATAR);
  expect(avatar('javascript:alert(1)')).toBe(DEFAULT_AVATAR);
  expect(avatar('https://x.com/a.jpg"onerror="alert(1)')).toBe(DEFAULT_AVATAR);
  expect(avatar('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
});
