import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from '../articles';
import { BlockService } from '../blocks';
import { CommentService } from '../comments';
import { ProfileService } from '../profiles';
import { NotificationService } from './notification.service';
import { NotificationsTable, notificationsMigrations } from './notifications.table';

export type { Notification, NotificationExport, NotificationPage, NotificationType } from './notification.service';
export { NotificationService } from './notification.service';

/** The notifications module. */
export const notificationsModule = () =>
  module('notifications')
    .require(ProfileService)
    .require(ArticleService)
    .require(CommentService)
    .require(BlockService)
    .use(ownTables(NotificationsTable))
    .use(notificationsMigrations)
    .register(provideRepository(NotificationsTable, { visibility: 'private' }))
    .provide(NotificationService, {
      deps: [ProfileService, ArticleService, CommentService, BlockService, repositoryToken(NotificationsTable)],
      visibility: 'public',
    });
