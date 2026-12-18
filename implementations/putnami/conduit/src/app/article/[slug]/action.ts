import { action } from '@putnami/web';
import { ConduitService } from '../../../server/conduit';
import { attempt, back, requireViewer } from '../../../server/web';

/** Every form of the article page, told apart by its `intent`. */
export default action()
  .params({ slug: String })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) => {
    const userId = requireViewer(ctx.user);
    const slug = ctx.params.slug;
    const here = `/article/${encodeURIComponent(slug)}`;
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    switch (form['intent']) {
      case 'favorite':
      case 'unfavorite':
        await conduit.favorite(userId, slug, form['intent'] === 'favorite');
        return back(here);
      case 'follow':
      case 'unfollow':
        await conduit.follow(form['username'] ?? '', userId, form['intent'] === 'follow');
        return back(here);
      case 'delete':
        await conduit.deleteArticle(userId, slug);
        return back('/');
      case 'comment': {
        const result = await attempt(() => conduit.addComment(userId, slug, { body: form['body'] }), {
          body: form['body'] ?? '',
        });
        return result.ok ? back(here) : result.failure;
      }
      case 'delete-comment': {
        const id = Number(form['commentId']);
        if (Number.isInteger(id)) await conduit.deleteComment(userId, slug, id);
        return back(here);
      }
      default:
        return back(here);
    }
  });
