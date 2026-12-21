import type { EditorValues } from '../ui/editor';

/** The fields of a posted article form: repeated `tagList` fields, plus a tag still typed in the tag field. */
export function editorValues(fields: Record<string, unknown>): EditorValues {
  const text = (name: string) => (typeof fields[name] === 'string' ? (fields[name] as string) : '');
  const raw = fields['tagList'];
  const listed = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
  const tags = [...listed, text('tagDraft')]
    .filter((tag): tag is string => typeof tag === 'string')
    .map((tag) => tag.trim());
  return {
    title: text('title'),
    description: text('description'),
    body: text('body'),
    tagList: [...new Set(tags.filter((tag) => tag !== ''))],
  };
}
