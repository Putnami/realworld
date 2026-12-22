import { Optional } from '@putnami/application';
import { normalizeTags } from '../domain/validation';

/** The fields the editor form posts. */
export const editorBody = {
  title: Optional(String),
  description: Optional(String),
  body: Optional(String),
  tags: Optional(String),
  tagInput: Optional(String),
};

export interface EditorForm {
  title?: string | null;
  description?: string | null;
  body?: string | null;
  tags?: string | null;
  tagInput?: string | null;
}

/** The tags of a posted editor form: the JSON list, plus a tag left typed in the input. */
export function tagsOf(form: EditorForm): string[] {
  let tags: string[] = [];
  try {
    const parsed: unknown = JSON.parse(form.tags || '[]');
    if (Array.isArray(parsed)) tags = parsed.filter((tag): tag is string => typeof tag === 'string');
  } catch {
    tags = [];
  }
  return normalizeTags([...tags, ...(form.tagInput ?? '').split(',')]);
}

export const valuesOf = (form: EditorForm) => ({
  title: form.title ?? '',
  description: form.description ?? '',
  body: form.body ?? '',
  tags: form.tags ?? '[]',
});
