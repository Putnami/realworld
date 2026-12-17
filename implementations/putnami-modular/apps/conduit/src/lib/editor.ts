import { Optional, redirect } from '@putnami/application';
import { ArticleService } from 'articles';
import { IdentityService } from 'identity';
import { action, invalid, loader } from '@putnami/web';
import { Session } from './session';
import type { CurrentUser } from './view';
import { currentUser, type Fields, field, list, messagesOf, seeOther } from './web';

/** What the editor shows: the signed-in user and the article's fields. */
export interface EditorData {
  user: CurrentUser;
  slug: string | null;
  title: string;
  description: string;
  body: string;
  tags: string[];
}

/** The editor's form state after a post that did not publish: a tag added or removed, or errors. */
export interface EditorState {
  title: string;
  description: string;
  body: string;
  tags: string[];
  errors: string[];
}

/** The loader of the editor: a new article, or the article of `slug`, which only its author edits. */
export const editorLoader = (withSlug: boolean) =>
  loader()
    .params({ slug: Optional(String) })
    .inject({ session: Session, identity: IdentityService, articles: ArticleService })
    .handle(async ({ session, identity, articles }, ctx): Promise<EditorData> => {
      const user = await currentUser(session, identity);
      if (!user) redirect('/login', 302);
      const me = user as CurrentUser;
      if (!withSlug) return { user: me, slug: null, title: '', description: '', body: '', tags: [] };
      const article = await articles.get(ctx.params.slug ?? '', session.userId());
      if (article.author.username !== me.username) redirect(`/article/${encodeURIComponent(article.slug)}`, 302);
      return {
        user: me,
        slug: article.slug,
        title: article.title,
        description: article.description,
        body: article.body,
        tags: article.tagList,
      };
    });

/**
 * The action of the editor. `publish` creates or updates the article through
 * the articles domain; without JavaScript, the tag buttons post `add-tag` or
 * `remove-tag:<tag>`, and the editor comes back with its tags changed.
 */
export const editorAction = (withSlug: boolean) =>
  action()
    .params({ slug: Optional(String) })
    .inject({ session: Session, articles: ArticleService })
    .handle(async ({ session, articles }, ctx) => {
      const userId = session.userId();
      if (!userId) return seeOther('/login');
      const fields = ((await ctx.body<Fields>()) ?? {}) as Fields;
      const intent = field(fields, 'intent');
      const pending = field(fields, 'tagInput').trim();
      let tags = list(fields, 'tagList');
      if (pending !== '' && !tags.includes(pending)) tags = [...tags, pending];
      const state: EditorState = {
        title: field(fields, 'title'),
        description: field(fields, 'description'),
        body: field(fields, 'body'),
        tags,
        errors: [],
      };
      if (intent.startsWith('remove-tag:')) {
        const removed = intent.slice('remove-tag:'.length);
        return invalid<EditorState>({ ...state, tags: tags.filter((tag) => tag !== removed) }, { status: 200 });
      }
      if (intent !== 'publish') return invalid<EditorState>(state, { status: 200 });

      const input = { title: state.title, description: state.description, body: state.body, tagList: tags };
      try {
        const article = withSlug
          ? await articles.update(userId, ctx.params.slug ?? '', input)
          : await articles.create(userId, input);
        return seeOther(`/article/${encodeURIComponent(article.slug)}`);
      } catch (error) {
        return invalid<EditorState>({ ...state, errors: messagesOf(error) });
      }
    });
