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
    .require(ArticleService)
    .require(CommentService)
    .require(BookmarkService)
    .require(ProfileService)
    .require(BlockService)
    .require(NotificationService)
    .provide(AccountService, {
      deps: [
        UserService,
        ArticleService,
        CommentService,
        BookmarkService,
        ProfileService,
        BlockService,
        NotificationService,
      ],
      visibility: 'public',
    });
