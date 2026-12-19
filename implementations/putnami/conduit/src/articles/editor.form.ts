import { redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import { errorLines } from '../lib/errors';
import type { EditorFailure } from '../ui/editor';
import type { ArticleService } from './articles.service';

/** The tags of the editor form: the pills it holds, plus a tag still typed in its input. */
function formTags(form: Record<string, string>): string[] {
  const tags = (form['tags'] ?? '').split(',');
  if (form['tagInput']) tags.push(form['tagInput']);
  return tags.map((tag) => tag.trim()).filter((tag) => tag !== '');
}

/** Creates the article (no slug) or updates it from the editor form, then shows it. */
export async function saveFromEditor(
  articles: ArticleService,
  userId: number | undefined,
  form: Record<string, string>,
  slug?: string,
) {
  if (userId === undefined) throw redirect('/login');
  if (form['intent'] === 'addTag') {
    // Enter in the tag input before the page hydrated: show the editor again with the tag added.
    const values = { title: form['title'] ?? '', description: form['description'] ?? '', body: form['body'] ?? '' };
    return { draft: { ...values, tagList: formTags(form) } };
  }
  const input = { title: form['title'], description: form['description'], body: form['body'], tagList: formTags(form) };
  try {
    const article = slug ? await articles.update(slug, userId, input) : await articles.create(userId, input);
    return redirect(`/article/${encodeURIComponent(article.slug)}`, 303);
  } catch (error) {
    return invalid<EditorFailure>({
      errors: errorLines(error),
      values: {
        title: input.title ?? '',
        description: input.description ?? '',
        body: input.body ?? '',
        tagList: input.tagList,
      },
    });
  }
}
