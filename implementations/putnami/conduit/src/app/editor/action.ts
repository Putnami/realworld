import { action } from '@putnami/web';
import { ConduitService } from '../../server/conduit';
import { editorInput } from '../../server/editor';
import { attempt, back, requireViewer } from '../../server/web';

export default action()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) => {
    const userId = requireViewer(ctx.user);
    const { input, values } = editorInput((await ctx.body<Record<string, string>>()) ?? {});
    const result = await attempt(() => conduit.createArticle(userId, input), values);
    return result.ok ? back(`/article/${encodeURIComponent(result.value.slug)}`) : result.failure;
  });
