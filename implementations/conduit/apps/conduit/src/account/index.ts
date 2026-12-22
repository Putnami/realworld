import { module } from '@putnami/application';
import { ArticleService } from '../articles';
import { BlockService } from '../blocks';
import { BookmarkService } from '../bookmarks';
import { CommentService } from '../comments';
import { UserService } from '../identity';
import { NotificationService } from '../notifications';
import { ProfileService } from '../profiles';
import { AccountService } from './account.service';

export type { AccountExport } from './account.service';
export { AccountService } from './account.service';

/** The account module. */
export const accountModule = () =>
  module('account')
    .require(UserService)
    .require(ProfileService)
    .require(BlockService)
    .require(ArticleService)
    .require(CommentService)
    .require(BookmarkService)
    .require(NotificationService)
    .provide(
      AccountService,
      (get) =>
        new AccountService({
          users: get(UserService),
          profiles: get(ProfileService),
          blocks: get(BlockService),
          articles: get(ArticleService),
          comments: get(CommentService),
          bookmarks: get(BookmarkService),
          notifications: get(NotificationService),
        }),
      { visibility: 'public' },
    );
