import { Application, module, type Module, type Plugin } from '@putnami/application';
import { ArticleService } from 'articles';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ProfileService } from 'profiles';
import { CommentService } from './comment.service';
import { CommentsTable, commentsMigrations } from './comments.table';

export type { Comment } from './comment.service';
export { CommentService } from './comment.service';

/** Resolves CommentService at start, so that it subscribes to article deletions before any request. */
class CommentsSubscription implements Plugin {
  readonly name = 'comments-subscription';

  async start(owner: Module): Promise<void> {
    const root = owner.getRoot();
    if (root instanceof Application) root.context.get(CommentService);
  }
}

/** The comments domain: the comments table is private, CommentService is public. */
export const commentsModule = module('comments')
  .require(ArticleService)
  .require(ProfileService)
  .use(ownTables(CommentsTable))
  .use(commentsMigrations)
  .use(new CommentsSubscription())
  .register(provideRepository(CommentsTable, { visibility: 'private' }))
  .provide(CommentService, {
    deps: [ArticleService, ProfileService, repositoryToken(CommentsTable)],
    visibility: 'public',
  });
