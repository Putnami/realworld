import { invalid } from '@putnami/web';
import type { EditorDraft } from '../components/Editor';
import { currentUserId } from './auth';
import { createArticle, updateArticle } from './conduit';
import { attempt, formFields, seeOther, type WebCtx } from './web';

export interface EditorFailure {
  draft: EditorDraft;
  errors?: Record<string, string[]>;
}

function parseTags(json: string | undefined): string[] {
  try {
    const value = JSON.parse(json ?? '[]');
    return Array.isArray(value) ? value.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

/** Publishes the editor's form: a new article, or the article `slug` names. */
export async function submitEditor(ctx: WebCtx, slug?: string) {
  const userId = currentUserId(ctx);
  if (!userId) return seeOther('/login');
  const fields = await formFields(ctx);
  const tagList = parseTags(fields['tagList']);
  const pending = (fields['tagInput'] ?? '').trim();
  if (pending && !tagList.includes(pending)) tagList.push(pending);
  const draft: EditorDraft = {
    title: fields['title'] ?? '',
    description: fields['description'] ?? '',
    body: fields['body'] ?? '',
    tagList,
  };
  // Enter in the tag input without JavaScript: show the form again with the tag added.
  if (fields['intent'] === 'addTag') return invalid<EditorFailure>({ draft }, { status: 200 });

  const result = await attempt(() => (slug ? updateArticle(slug, userId, draft) : createArticle(userId, draft)));
  if (!result.value) return invalid<EditorFailure>({ draft, errors: result.errors });
  return seeOther(`/article/${encodeURIComponent(result.value.slug)}`);
}
