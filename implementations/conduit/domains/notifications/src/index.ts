import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { UserService } from 'identity';
import { ProfileService } from 'profiles';
import { NotificationService } from './notification.service';
import { NotificationsTable, notificationsMigrations } from './notifications.table';

export type { ExportedNotification, Notification, NotificationPage, NotificationType } from './notification.service';
export { NotificationService } from './notification.service';

/** The notifications module. */
export const notificationsModule = () =>
  module('notifications')
    .require(UserService)
    .require(ProfileService)
    .require(ArticleService)
    .require(CommentService)
    .use(ownTables(NotificationsTable))
    .use(notificationsMigrations)
    .register(provideRepository(NotificationsTable, { visibility: 'private' }))
    .provide(NotificationService, {
      deps: [UserService, ProfileService, ArticleService, CommentService, repositoryToken(NotificationsTable)],
      visibility: 'public',
    });
