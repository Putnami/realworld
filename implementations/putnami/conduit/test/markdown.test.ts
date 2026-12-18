import { expect, it } from 'bun:test';
import { renderMarkdown } from '../src/server/markdown';

it('renders markdown and escapes raw HTML and script URLs', () => {
  expect(renderMarkdown('# Title')).toContain('<h1>Title</h1>');
  const html = renderMarkdown(
    'Before <script>alert(1)</script> [x](javascript:alert(1)) <img src=x onerror="alert(1)">',
  );
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('<img src=x');
  expect(html).not.toContain('javascript:');
});
