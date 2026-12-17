import { NotFoundException, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { article } from '../../../server/conduit';
import { attempt, viewer } from '../../../server/web';

export default loader(async (ctx) => {
  const user = await viewer(ctx);
  if (!user) redirect('/login', 303);
  const slug = ctx.params['slug'] ?? '';
  const { value } = await attempt(() => article(slug));
  if (!value) throw new NotFoundException(`No article ${slug}`);
  if (value.author.username !== user.username) redirect(`/article/${encodeURIComponent(slug)}`, 303);
  return {
    draft: { title: value.title, description: value.description, body: value.body ?? '', tagList: value.tagList },
  };
});
