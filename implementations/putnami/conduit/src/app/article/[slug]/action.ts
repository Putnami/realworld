import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/current';
import { BookmarkService } from '../../../bookmarks/bookmarks.service';
import { CommentService } from '../../../comments/comments.service';
import { UserService } from '../../../users/users.service';

/** A local path to come back to after the action, or the article itself. */
function backTo(back: string | undefined, slug: string): string {
  return back?.startsWith('/') && !back.startsWith('//') ? back : `/article/${encodeURIComponent(slug)}`;
}

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, users, bookmarks }, ctx) => {
    const id = viewerId(ctx);
    if (id === undefined) throw redirect('/login');
    const slug = ctx.params.slug;
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    switch (form['intent']) {
      case 'favorite':
      case 'unfavorite':
        await articles.favorite(slug, id, form['intent'] === 'favorite');
        return redirect(backTo(form['back'], slug), 303);
      case 'bookmark':
        await bookmarks.add(slug, id);
        break;
      case 'unbookmark':
        await bookmarks.remove(slug, id);
        break;
      case 'follow':
      case 'unfollow':
        await users.follow(id, form['username'] ?? '', form['intent'] === 'follow');
        break;
      case 'delete':
        await articles.remove(slug, id);
        return redirect('/', 303);
      case 'comment':
        if ((form['body'] ?? '').trim() !== '') await comments.add(slug, id, { body: form['body'] });
        break;
      case 'deleteComment':
        await comments.remove(slug, Number(form['commentId']), id);
        break;
    }
    return redirect(backTo(undefined, slug), 303);
  });
