import type { ArticleInput } from 'articles';

export interface EditorFields {
  title?: string | undefined;
  description?: string | undefined;
  body?: string | undefined;
  tagList?: string | undefined;
  tagInput?: string | undefined;
}

/** The tags of the editor: the JSON list of its pills, then whatever is left in the tag field. */
export function editorTags(fields: EditorFields): string[] {
  let tags: string[] = [];
  try {
    const parsed: unknown = JSON.parse(fields.tagList ?? '[]');
    if (Array.isArray(parsed)) tags = parsed.filter((t): t is string => typeof t === 'string');
  } catch {
    tags = [];
  }
  for (const extra of (fields.tagInput ?? '').split(/[,\s]+/)) if (extra.trim()) tags.push(extra.trim());
  return [...new Set(tags.map((t) => t.trim()).filter(Boolean))];
}

export function editorInput(fields: EditorFields): ArticleInput {
  return {
    title: fields.title ?? '',
    description: fields.description ?? '',
    body: fields.body ?? '',
    tagList: editorTags(fields),
  };
}
