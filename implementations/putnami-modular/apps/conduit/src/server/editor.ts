import { redirect } from '@putnami/application';
import type { ArticleInput } from 'articles';

interface EditorForm {
  title?: string;
  description?: string;
  body?: string;
  tagList?: string;
}

/** Reads the editor's form into the input of the articles service. */
export function editorInput(form: EditorForm | undefined): { input: ArticleInput; values: Record<string, string> } {
  let tagList: string[] = [];
  try {
    const parsed: unknown = JSON.parse(form?.tagList || '[]');
    if (Array.isArray(parsed)) tagList = parsed.map(String);
  } catch {
    tagList = [];
  }
  const values = { title: form?.title ?? '', description: form?.description ?? '', body: form?.body ?? '' };
  return { input: { ...values, tagList }, values };
}

export const toArticle = (slug: string) => redirect(`/article/${encodeURIComponent(slug)}`, 303);
