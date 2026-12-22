import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from '../articles';
import { BlockService } from '../blocks';
import { CommentService } from '../comments';
import { UserService } from '../identity';
import { ProfileService } from '../profiles';
import { NotificationService } from './notification.service';
import { NotificationsTable, notificationsMigrations } from './notifications.table';

export type { Notification, NotificationPage, OwnNotification } from './notification.service';
export { NotificationService } from './notification.service';

/** The notifications module. */
export const notificationsModule = () =>
  module('notifications')
    .require(UserService)
    .require(ProfileService)
    .require(ArticleService)
    .require(CommentService)
    .require(BlockService)
    .use(ownTables(NotificationsTable))
    .use(notificationsMigrations)
    .register(provideRepository(NotificationsTable, { visibility: 'private' }))
    .provide(NotificationService, {
      deps: [
        UserService,
        ProfileService,
        ArticleService,
        CommentService,
        BlockService,
        repositoryToken(NotificationsTable),
      ],
      visibility: 'public',
    });
