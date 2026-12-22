import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** What happened around a user's articles. */
export const NotificationsTable = Table('notifications', {
  id: Key(Uuid),
  userId: Column(Uuid),
  type: Column(String),
  actorId: Column(Uuid),
  articleId: Column(Optional(Uuid)),
  commentId: Column(Optional(String)),
  read: Column(Boolean),
  createdAt: Column(DateIso),
});

export type NotificationRow = InferTable<typeof NotificationsTable>;

export const notificationsMigrations = {
  name: 'notifications-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'notifications',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000100-create-notifications',
          sql: `CREATE TABLE notifications (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL,
            type TEXT NOT NULL,
            actor_id UUID NOT NULL,
            article_id UUID,
            comment_id TEXT,
            read BOOLEAN NOT NULL DEFAULT false,
            created_at TIMESTAMPTZ NOT NULL
          );
          CREATE INDEX notifications_user_created ON notifications (user_id, created_at DESC);
          CREATE INDEX notifications_article ON notifications (article_id);`,
          down: 'DROP TABLE notifications;',
        },
      ],
    }),
  ],
};
