import { redirect } from '@putnami/application';
import { action, invalid, OneOf, Optional } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { errorMessages } from 'identity';
import { ProfileService } from 'profiles';
import { safePath } from '../../../lib/format';

export interface ArticleActionFailure {
  errors: string[];
}

/**
 * Every form about an article posts here, from its page or from a list:
 * favorite, follow its author, bookmark it, delete it, comment, delete a comment.
 */
export default action()
  .params({ slug: String })
  .body({
    intent: OneOf(
      'favorite',
      'unfavorite',
      'follow',
      'unfollow',
      'delete',
      'comment',
      'deleteComment',
      'bookmark',
      'unbookmark',
    ),
    returnTo: Optional(String),
    body: Optional(String),
    commentId: Optional(String),
  })
  .inject({ articles: ArticleService, comments: CommentService, profiles: ProfileService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, profiles, bookmarks }, ctx) => {
    const userId = ctx.user?.sub;
    if (!userId) return redirect('/login', 303);
    const { intent, returnTo, body, commentId } = await ctx.body();
    const slug = ctx.params.slug;
    const back = safePath(returnTo, `/article/${encodeURIComponent(slug)}`);
    try {
      switch (intent) {
        case 'favorite':
          await articles.favorite(userId, slug);
          break;
        case 'unfavorite':
          await articles.unfavorite(userId, slug);
          break;
        case 'follow':
          await profiles.follow(userId, (await articles.get(slug)).author.username);
          break;
        case 'unfollow':
          await profiles.unfollow(userId, (await articles.get(slug)).author.username);
          break;
        case 'delete':
          await articles.delete(userId, slug);
          return redirect('/', 303);
        case 'comment':
          await comments.add(userId, slug, body ?? '');
          break;
        case 'bookmark':
          await bookmarks.add(userId, slug);
          break;
        case 'unbookmark':
          await bookmarks.remove(userId, slug);
          break;
        case 'deleteComment':
          await comments.delete(userId, slug, Number(commentId));
          break;
      }
      return redirect(back, 303);
    } catch (error) {
      const errors = errorMessages(error);
      if (!errors) throw error;
      return invalid<ArticleActionFailure>({ errors });
    }
  });
