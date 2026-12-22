import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { ProfileService } from 'profiles';
import { field, formErrors } from '../../../lib/forms';

/** A same-site path to come back to after a toggle posted from a list. */
const backTo = (value: string, fallback: string) =>
  value.startsWith('/') && !value.startsWith('//') ? value : fallback;

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService, bookmarks: BookmarkService, comments: CommentService, profiles: ProfileService })
  .handle(async ({ articles, bookmarks, comments, profiles }, ctx) => {
    const id = ctx.user?.sub;
    if (!id) return redirect('/login', 303);
    const slug = ctx.params.slug;
    const form = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    const here = `/article/${slug}`;
    const back = backTo(field(form, 'back'), here);
    try {
      switch (field(form, 'intent')) {
        case 'favorite':
          await articles.favorite(id, slug);
          return redirect(back, 303);
        case 'unfavorite':
          await articles.unfavorite(id, slug);
          return redirect(back, 303);
        case 'bookmark':
          await bookmarks.add(id, slug);
          return redirect(here, 303);
        case 'unbookmark':
          await bookmarks.remove(id, slug);
          return redirect(here, 303);
        case 'follow':
          await profiles.follow(id, field(form, 'username'));
          return redirect(here, 303);
        case 'unfollow':
          await profiles.unfollow(id, field(form, 'username'));
          return redirect(here, 303);
        case 'delete':
          await articles.delete(id, slug);
          return redirect('/', 303);
        case 'comment':
          await comments.add(id, slug, field(form, 'body'));
          return redirect(here, 303);
        case 'deleteComment':
          await comments.delete(id, slug, Number(field(form, 'commentId')));
          return redirect(here, 303);
        default:
          return redirect(here, 303);
      }
    } catch (error) {
      return formErrors(error);
    }
  });
