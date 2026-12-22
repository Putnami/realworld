import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import type { EditorValues } from '../../../components/EditorForm';
import { viewerId } from '../../../http/request';
import { UserService } from '../../../identity';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx): Promise<EditorValues> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const article = await articles.get(ctx.params.slug, id).catch(() => undefined);
    const me = await users.byId(id);
    if (!article || article.author.username !== me?.username) throw redirect(`/article/${ctx.params.slug}`);
    const { title, description, body, tagList } = article;
    return { title, description, body, tagList };
  });
