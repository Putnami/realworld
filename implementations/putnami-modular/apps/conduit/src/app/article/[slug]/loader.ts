import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { IdentityService } from 'identity';
import type { ArticleView, ProfileView } from '../../../lib/types';
import { viewerId } from '../../../server/auth';
import { renderMarkdown } from '../../../server/markdown';
import { notFoundOn } from '../../../server/not-found';

export interface CommentView {
  id: number;
  body: string;
  createdAt: string;
  author: ProfileView;
}

export interface ArticlePageData {
  article: ArticleView & { bodyHtml: string };
  comments: CommentView[];
  viewer: { username: string; image: string | null } | null;
  bookmarked: boolean;
}

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, bookmarks: BookmarkService, comments: CommentService, identity: IdentityService })
  .handle(async ({ articles, bookmarks, comments, identity }, ctx): Promise<ArticlePageData> => {
    const id = viewerId(ctx);
    const { body, ...article } = await notFoundOn(articles.get(ctx.params.slug, id));
    const session = id ? await identity.current(id) : undefined;
    return {
      article: { ...article, bodyHtml: renderMarkdown(body) },
      comments: await comments.list(ctx.params.slug, id),
      viewer: session ? { username: session.username, image: session.image } : null,
      bookmarked: id ? await bookmarks.isBookmarked(id, ctx.params.slug) : false,
    };
  });
