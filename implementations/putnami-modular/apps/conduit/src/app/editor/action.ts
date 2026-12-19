import { redirect } from '@putnami/application';
import { action, invalid, Optional } from '@putnami/web';
import { ArticleService } from 'articles';
import { errorMessages } from 'identity';
import type { EditorFailure } from '../../components/editor';
import { editorInput, editorTags } from '../../server/editor';

/** Publishes a new article. */
export default action()
  .body({
    title: Optional(String),
    description: Optional(String),
    body: Optional(String),
    tagList: Optional(String),
    tagInput: Optional(String),
  })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const fields = await ctx.body();
    const userId = ctx.user?.sub;
    if (!userId) return redirect('/login', 303);
    try {
      const article = await articles.create(userId, editorInput(fields));
      return redirect(`/article/${encodeURIComponent(article.slug)}`, 303);
    } catch (error) {
      const errors = errorMessages(error);
      if (!errors) throw error;
      return invalid<EditorFailure>({
        errors,
        title: fields.title ?? '',
        description: fields.description ?? '',
        body: fields.body ?? '',
        tagList: editorTags(fields),
      });
    }
  });
