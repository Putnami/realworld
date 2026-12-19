import { NotFoundException } from '@putnami/application';
import { loader } from '@putnami/web';
import { type Article, ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { type Comment, CommentService } from 'comments';
import { errorMessages, IdentityService } from 'identity';
import { renderMarkdown } from '../../../lib/markdown';

export interface ArticleData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  /** Whether the signed-in user bookmarked the article; false when signed out. */
  bookmarked: boolean;
  viewer: { username: string; image: string | null } | null;
}

/** An article, its rendered body and its comments. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, comments: CommentService, identity: IdentityService, bookmarks: BookmarkService })
  .handle(async ({ articles, comments, identity, bookmarks }, ctx): Promise<ArticleData> => {
    const viewerId = ctx.user?.sub;
    try {
      const [article, list, viewer, bookmarked] = await Promise.all([
        articles.get(ctx.params.slug, viewerId),
        comments.list(ctx.params.slug, viewerId),
        viewerId ? identity.get(viewerId) : Promise.resolve(undefined),
        viewerId ? bookmarks.isBookmarked(viewerId, ctx.params.slug) : Promise.resolve(false),
      ]);
      return {
        article,
        bodyHtml: renderMarkdown(article.body),
        comments: list,
        bookmarked,
        viewer: viewer ? { username: viewer.username, image: viewer.image } : null,
      };
    } catch (error) {
      if (errorMessages(error)) throw new NotFoundException('No such article');
      throw error;
    }
  });
