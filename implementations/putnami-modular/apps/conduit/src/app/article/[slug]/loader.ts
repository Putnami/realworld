import { NotFoundException } from '@putnami/application';
import { loader } from '@putnami/web';
import { type Article, ArticleService } from 'articles';
import { type Comment, CommentService } from 'comments';
import { errorMessages, IdentityService } from 'identity';
import { renderMarkdown } from '../../../lib/markdown';

export interface ArticleData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  viewer: { username: string; image: string | null } | null;
}

/** An article, its rendered body and its comments. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, identity: IdentityService })
  .handle(async ({ articles, comments, identity }, ctx): Promise<ArticleData> => {
    const viewerId = ctx.user?.sub;
    try {
      const [article, list, viewer] = await Promise.all([
        articles.get(ctx.params.slug, viewerId),
        comments.list(ctx.params.slug, viewerId),
        viewerId ? identity.get(viewerId) : Promise.resolve(undefined),
      ]);
      return {
        article,
        bodyHtml: renderMarkdown(article.body),
        comments: list,
        viewer: viewer ? { username: viewer.username, image: viewer.image } : null,
      };
    } catch (error) {
      if (errorMessages(error)) throw new NotFoundException('No such article');
      throw error;
    }
  });
