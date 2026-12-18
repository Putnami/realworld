import type { ArticleInput } from 'articles';
import type { EditorValues } from '../components/Editor';

export interface EditorForm {
  title?: string;
  description?: string;
  body?: string;
  tags?: string;
  tagInput?: string;
}

/** The article fields of an editor submission, tags merged from the JSON field and the tag input. */
export function editorInput(form: EditorForm): { input: ArticleInput; values: EditorValues } {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(form.tags ?? '[]');
    if (Array.isArray(parsed)) tags = parsed.filter((t): t is string => typeof t === 'string');
  } catch {
    tags = [];
  }
  const pending = form.tagInput?.trim();
  if (pending && !tags.includes(pending)) tags.push(pending);
  const values = { title: form.title ?? '', description: form.description ?? '', body: form.body ?? '', tagList: tags };
  return { input: { ...values }, values };
}
