import { OneOf, Optional, redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';
import { CommentService } from '../../../comments';
import { formAction } from '../../../lib';
import { UserService } from '../../../users';

/** A local path to go back to after a favorite from a list, else the article. */
const safeReturn = (returnTo: string | undefined, fallback: string) =>
  returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : fallback;

/** The buttons of an article page and of the previews: favorite, follow, comment, delete. */
export default action()
  .params({ slug: String })
  .body({
    intent: OneOf('favorite', 'unfavorite', 'follow', 'unfollow', 'delete', 'comment', 'deleteComment'),
    returnTo: Optional(String),
    body: Optional(String),
    commentId: Optional(String),
    author: Optional(String),
  })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx) => {
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    const { slug } = ctx.params;
    const form = await ctx.body();
    const here = `/article/${slug}`;
    return formAction(async () => {
      switch (form.intent) {
        case 'favorite':
        case 'unfavorite':
          await articles.favorite(slug, id, form.intent === 'favorite');
          return redirect(safeReturn(form.returnTo, here), 303);
        case 'follow':
        case 'unfollow':
          await users.follow(form.author ?? '', id, form.intent === 'follow');
          return redirect(here, 303);
        case 'delete':
          await articles.remove(slug, id);
          return redirect('/', 303);
        case 'comment':
          await comments.add(slug, id, { body: form.body });
          return redirect(here, 303);
        case 'deleteComment':
          await comments.remove(slug, Number(form.commentId), id);
          return redirect(here, 303);
      }
    });
  });
