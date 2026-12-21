import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { localPath } from '../../../auth/session';
import { viewerId } from '../../../auth/viewer';
import { CommentService } from '../../../comments/comments.service';
import { DomainError } from '../../../lib/errors';
import { UserService } from '../../../users/users.service';

export interface ArticleFailure {
  errors: Record<string, string[]>;
}

/**
 * Every form of the article page, by intent: favorite, unfavorite, follow, unfollow,
 * comment, deleteComment, delete. A feed's favorite button posts here too, with `returnTo`.
 */
export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, users: UserService })
  .handle(async ({ articles, comments, users }, ctx) => {
    const viewer = viewerId(ctx);
    if (!viewer) return redirect('/login', 303);
    const fields = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    const { slug } = ctx.params;
    const back = localPath(fields['returnTo'], `/article/${slug}`);
    try {
      switch (fields['intent']) {
        case 'favorite':
        case 'unfavorite':
          await articles.favorite(slug, viewer, fields['intent'] === 'favorite');
          return redirect(back, 303);
        case 'follow':
        case 'unfollow':
          await users.follow(viewer, String(fields['username'] ?? ''), fields['intent'] === 'follow');
          return redirect(back, 303);
        case 'comment': {
          const body = typeof fields['body'] === 'string' ? fields['body'].trim() : '';
          if (body === '') return invalid<ArticleFailure>({ errors: { body: ["can't be blank"] } });
          await comments.add(slug, viewer, body);
          return redirect(back, 303);
        }
        case 'deleteComment':
          await comments.remove(slug, viewer, Number(fields['commentId']));
          return redirect(back, 303);
        case 'delete':
          await articles.remove(slug, viewer);
          return redirect('/', 303);
        default:
          return invalid<ArticleFailure>({ errors: { intent: ['is invalid'] } }, { status: 400 });
      }
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return invalid<ArticleFailure>({ errors: error.body.errors }, { status: error.status });
    }
  });
