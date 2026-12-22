import { Optional, redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { formAction } from '../../../auth/session';
import { viewerOf } from '../../../auth/viewer';
import { CommentService } from '../../../comments/comments.service';
import { unprocessable } from '../../../domain/errors';
import { UserService } from '../../../users/users.service';

/** The buttons and forms of an article page, and the favorite buttons of the article lists. */
export default action()
  .params({ slug: String })
  .body({
    intent: String,
    back: Optional(String),
    author: Optional(String),
    body: Optional(String),
    commentId: Optional(String),
  })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx) => {
    const viewerId = viewerOf(ctx);
    if (!viewerId) return redirect('/login', 303);
    const { slug } = ctx.params;
    const form = await ctx.body();
    const here = `/article/${slug}`;
    const back = form.back?.startsWith('/') && !form.back.startsWith('//') ? form.back : here;
    switch (form.intent) {
      case 'favorite':
      case 'unfavorite':
        await articles.favorite(viewerId, slug, form.intent === 'favorite');
        return redirect(back, 303);
      case 'follow':
      case 'unfollow':
        await users.follow(viewerId, form.author ?? '', form.intent === 'follow');
        return redirect(here, 303);
      case 'delete':
        await articles.remove(viewerId, slug);
        return redirect('/', 303);
      case 'comment':
        return formAction({ body: form.body ?? '' }, async () => {
          if (!form.body?.trim()) throw unprocessable('body', "can't be blank");
          await comments.add(slug, viewerId, form.body);
          return redirect(here, 303);
        });
      case 'deleteComment':
        await comments.remove(slug, viewerId, Number(form.commentId));
        return redirect(here, 303);
      default:
        return redirect(here, 303);
    }
  });
