import { expect, it } from 'bun:test';
import { slugify } from '../src/articles/articles.service';
import { ConduitError } from '../src/domain/errors';
import { checkEmail, normalizeTags, optionalString, optionalTags } from '../src/domain/validation';
import { renderMarkdown } from '../src/lib/markdown';

it('slugifies a title with a unique suffix', () => {
  expect(slugify('How to Train Your Dragon!')).toMatch(/^how-to-train-your-dragon-[0-9a-f]{8}$/);
  expect(slugify('Été à Paris')).toMatch(/^ete-a-paris-/);
});

it('normalizes tags and refuses a null tag list', () => {
  expect(normalizeTags([' a ', 'b', 'a', ''])).toEqual(['a', 'b']);
  expect(optionalTags({})).toBeUndefined();
  expect(() => optionalTags({ tagList: null })).toThrow(ConduitError);
});

it('turns a blank nullable field into null', () => {
  expect(optionalString({ bio: '' }, 'bio', { nullable: true })).toBeNull();
  expect(() => optionalString({ email: '' }, 'email')).toThrow("email can't be blank");
  expect(() => checkEmail('nope')).toThrow('email is invalid');
});

it('renders Markdown with raw HTML escaped', () => {
  const html = renderMarkdown('**bold** <script>alert(1)</script> [x](javascript:alert(1))');
  expect(html).toContain('<strong>bold</strong>');
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('javascript:');
});
