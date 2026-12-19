import { NotFoundException, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { errorMessages } from 'identity';
import type { EditorValues } from '../../../components/editor';

/** The editor of an existing article, for its author. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<EditorValues | ReturnType<typeof redirect>> => {
    const userId = ctx.user?.sub;
    if (!userId) return redirect('/login', 302);
    try {
      const article = await articles.get(ctx.params.slug, userId);
      return { title: article.title, description: article.description, body: article.body, tagList: article.tagList };
    } catch (error) {
      if (errorMessages(error)) throw new NotFoundException('No such article');
      throw error;
    }
  });
