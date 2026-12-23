import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { ProfileService } from 'profiles';
import { failed, toLogin } from '../../../server/forms';
import { userIdOf } from '../../../server/request';

interface ArticleForm {
  intent?: string;
  body?: string;
  commentId?: string;
  username?: string;
}

/** Every form of the article page: favorite, follow, bookmark, delete, comment. */
export default action()
  .inject({ articles: ArticleService, comments: CommentService, profiles: ProfileService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, profiles, bookmarks }, ctx) => {
    const userId = userIdOf(ctx);
    if (!userId) return toLogin();
    const slug = ctx.params['slug'] as string;
    const form = (await ctx.body<ArticleForm>()) ?? {};
    const here = () => redirect(`/article/${encodeURIComponent(slug)}`, 303);
    try {
      switch (form.intent) {
        case 'favorite':
          await articles.favorite(userId, slug);
          return here();
        case 'unfavorite':
          await articles.unfavorite(userId, slug);
          return here();
        case 'follow':
          await profiles.follow(userId, form.username ?? '');
          return here();
        case 'unfollow':
          await profiles.unfollow(userId, form.username ?? '');
          return here();
        case 'bookmark':
          await bookmarks.add(userId, slug);
          return here();
        case 'unbookmark':
          await bookmarks.remove(userId, slug);
          return here();
        case 'delete':
          await articles.delete(userId, slug);
          return redirect('/', 303);
        case 'comment':
          await comments.add(userId, slug, form.body);
          return here();
        case 'delete-comment':
          await comments.remove(userId, slug, Number(form.commentId));
          return here();
        default:
          return here();
      }
    } catch (error) {
      return failed(error, { body: form.body ?? '' });
    }
  });
