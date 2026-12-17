import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { ProfileService } from 'profiles';
import { action, invalid } from '@putnami/web';
import { Session } from '../../../lib/session';
import { type Fields, field, here, messagesOf, seeOther } from '../../../lib/web';

export interface CommentFailure {
  body: string;
  errors: string[];
}

/** The forms of the article page: favorite, follow, bookmark, delete the article, post or delete a comment. */
export default action()
  .params({ slug: String })
  .inject({
    session: Session,
    articles: ArticleService,
    profiles: ProfileService,
    comments: CommentService,
    bookmarks: BookmarkService,
  })
  .handle(async ({ session, articles, profiles, comments, bookmarks }, ctx) => {
    const userId = session.userId();
    if (!userId) return seeOther('/login');
    const slug = ctx.params.slug;
    const fields = ((await ctx.body<Fields>()) ?? {}) as Fields;
    switch (field(fields, 'intent')) {
      case 'favorite':
        await articles.favorite(userId, slug);
        break;
      case 'unfavorite':
        await articles.unfavorite(userId, slug);
        break;
      case 'follow':
        await profiles.follow(userId, field(fields, 'username'));
        break;
      case 'unfollow':
        await profiles.unfollow(userId, field(fields, 'username'));
        break;
      case 'bookmark':
        await bookmarks.bookmark(userId, slug);
        break;
      case 'unbookmark':
        await bookmarks.unbookmark(userId, slug);
        break;
      case 'delete-article':
        await articles.delete(userId, slug);
        return seeOther('/');
      case 'comment':
        try {
          await comments.add(userId, slug, { body: field(fields, 'body') });
        } catch (error) {
          return invalid<CommentFailure>({ body: field(fields, 'body'), errors: messagesOf(error) });
        }
        break;
      case 'delete-comment':
        await comments.delete(userId, slug, Number(field(fields, 'commentId')));
        break;
    }
    return seeOther(here(ctx.req));
  });
