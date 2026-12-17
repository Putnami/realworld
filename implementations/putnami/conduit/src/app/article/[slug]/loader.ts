import { NotFoundException } from '@putnami/application';
import { loader } from '@putnami/web';
import { article, comments, isBookmarked } from '../../../server/conduit';
import { renderMarkdown } from '../../../server/markdown';
import { attempt, viewer } from '../../../server/web';

export default loader(async (ctx) => {
  const slug = ctx.params['slug'] ?? '';
  const user = await viewer(ctx);
  const viewerId = user ? Number(ctx.user?.['sub']) : undefined;
  const { value } = await attempt(() => article(slug, viewerId));
  if (!value) throw new NotFoundException(`No article ${slug}`);
  return {
    article: value,
    html: renderMarkdown(value.body ?? ''),
    comments: await comments(slug, viewerId),
    bookmarked: await isBookmarked(slug, viewerId),
    viewer: user ? { username: user.username, image: user.image } : null,
  };
});
