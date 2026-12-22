import type { ArticleInput } from '../articles';

/** The article fields of the editor form; a tag typed but not yet added with Enter still counts. */
export function articleInputOf(form: Record<string, string>): ArticleInput {
  let tagList: string[] = [];
  try {
    const parsed: unknown = JSON.parse(form['tagList'] ?? '[]');
    if (Array.isArray(parsed)) tagList = parsed.filter((tag): tag is string => typeof tag === 'string');
  } catch {
    tagList = [];
  }
  const pending = (form['tagInput'] ?? '').trim();
  if (pending && !tagList.includes(pending)) tagList.push(pending);
  return { title: form['title'] ?? '', description: form['description'] ?? '', body: form['body'] ?? '', tagList };
}
