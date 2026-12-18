import { redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import type { EditorFailure } from '../lib/editor';
import { createArticle, updateArticle } from './articles';
import { formFields, messagesOf, requireViewer } from './web';

const parseTags = (raw: string | undefined): string[] => {
  try {
    const tags = JSON.parse(raw ?? '[]');
    return Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : [];
  } catch {
    return [];
  }
};

/** Publishes the editor's form: a new article, or the article `slug` names. */
export async function publish(
  ctx: Parameters<typeof requireViewer>[0] & { body: () => Promise<unknown> },
  slug?: string,
) {
  const viewer = requireViewer(ctx);
  const fields = await formFields(ctx);
  const values = {
    title: fields['title'] ?? '',
    description: fields['description'] ?? '',
    body: fields['body'] ?? '',
    tags: parseTags(fields['tags']),
  };
  // Enter in the tag field before the page hydrated: add the tag and show the form again.
  const pending = fields['tagInput']?.trim();
  if (pending) {
    if (!values.tags.includes(pending)) values.tags.push(pending);
    return invalid<EditorFailure>({ ...values, errors: [] }, { status: 200 });
  }
  const input = { title: values.title, description: values.description, body: values.body, tagList: values.tags };
  try {
    const article = slug ? await updateArticle(viewer, slug, input) : await createArticle(viewer, input);
    return redirect(`/article/${encodeURIComponent(article.slug)}`, 303);
  } catch (error) {
    return invalid<EditorFailure>({ ...values, errors: messagesOf(error) });
  }
}
