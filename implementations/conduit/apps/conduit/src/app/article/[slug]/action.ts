import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { BookmarkService } from '../../../bookmarks';
import { CommentService } from '../../../comments';
import { viewerId } from '../../../http/request';
import type { FormFailure } from '../../../lib/view';
import { ProfileService } from '../../../profiles';
import { errorLines } from '../../../web/session';

/** A local path to come back to, never another site. */
function backTo(value: string | undefined, fallback: string): string {
  return value?.startsWith('/') && !value.startsWith('//') ? value : fallback;
}

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, profiles: ProfileService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, profiles, bookmarks }, ctx) => {
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    const slug = ctx.params.slug;
    const here = `/article/${slug}`;
    try {
      switch (form['intent']) {
        case 'favorite':
          await articles.favorite(id, slug);
          return redirect(backTo(form['redirectTo'], here), 303);
        case 'unfavorite':
          await articles.unfavorite(id, slug);
          return redirect(backTo(form['redirectTo'], here), 303);
        case 'follow':
          await profiles.follow(id, form['username'] ?? '');
          return redirect(here, 303);
        case 'unfollow':
          await profiles.unfollow(id, form['username'] ?? '');
          return redirect(here, 303);
        case 'bookmark':
          await bookmarks.add(id, slug);
          return redirect(here, 303);
        case 'unbookmark':
          await bookmarks.remove(id, slug);
          return redirect(here, 303);
        case 'delete':
          await articles.delete(id, slug);
          return redirect('/', 303);
        case 'comment':
          await comments.add(id, slug, form['body']);
          return redirect(here, 303);
        case 'deleteComment':
          await comments.delete(id, slug, Number(form['commentId']));
          return redirect(here, 303);
        default:
          return invalid<FormFailure>({ errors: ['intent is unknown'] });
      }
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error) });
    }
  });
