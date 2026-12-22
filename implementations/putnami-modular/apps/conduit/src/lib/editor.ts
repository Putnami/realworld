import type { ArticleInput } from 'articles';
import { field } from './forms';

/** The article fields of the editor form; tags come from the chips and from what is still typed. */
export const editorInput = (form: Record<string, unknown>): ArticleInput & { tagList: string[] } => {
  const tags = `${field(form, 'tags')},${field(form, 'tagInput')}`
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
  return {
    title: field(form, 'title'),
    description: field(form, 'description'),
    body: field(form, 'body'),
    tagList: [...new Set(tags)],
  };
};

export const editorValues = (input: ReturnType<typeof editorInput>) => ({
  title: String(input.title),
  description: String(input.description),
  body: String(input.body),
  tagList: input.tagList,
});
