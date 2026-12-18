import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { ProfileService } from 'profiles';
import { formErrors, requireViewerOrLogin } from '../../../server/session';

interface ArticleForm {
  intent?: string;
  username?: string;
  body?: string;
  commentId?: string;
}

/** Every button of the article page posts here and names its intent. */
export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService, bookmarks: BookmarkService, comments: CommentService, profiles: ProfileService })
  .handle(async ({ articles, bookmarks, comments, profiles }, ctx) => {
    const userId = requireViewerOrLogin(ctx);
    const slug = ctx.params.slug;
    const form = (await ctx.body<ArticleForm>()) ?? {};
    // redirect() throws: build the answer only once the change is done.
    const back = () => redirect(`/article/${slug}`, 303);
    try {
      switch (form.intent) {
        case 'favorite':
          await articles.favorite(userId, slug);
          return back();
        case 'unfavorite':
          await articles.unfavorite(userId, slug);
          return back();
        case 'bookmark':
          await bookmarks.add(userId, slug);
          return back();
        case 'unbookmark':
          await bookmarks.remove(userId, slug);
          return back();
        case 'follow':
          await profiles.follow(userId, form.username ?? '');
          return back();
        case 'unfollow':
          await profiles.unfollow(userId, form.username ?? '');
          return back();
        case 'delete':
          await articles.delete(userId, slug);
          return redirect('/', 303);
        case 'comment':
          await comments.add(userId, slug, { body: form.body });
          return back();
        case 'delete-comment':
          await comments.delete(userId, slug, Number(form.commentId));
          return back();
        default:
          return back();
      }
    } catch (error) {
      return invalid({ errors: formErrors(error) });
    }
  });
