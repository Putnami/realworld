import type { InferTable } from '@putnami/database';
import { Column, DateIso, Int, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** What happened around a user: `userId` is told that `actorId` acted. */
export const NotificationsTable = Table('notifications', {
  id: Key(Uuid),
  userId: Column(Uuid),
  actorId: Column(Uuid),
  type: Column(String),
  articleId: Column(Optional(Uuid)),
  commentId: Column(Optional(Int)),
  read: Column(Boolean),
  createdAt: Column(DateIso, { default: 'now()' }),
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
          name: '20261222000600-create-notifications',
          sql: `CREATE TABLE notifications (
            id UUID PRIMARY KEY,
            user_id UUID NOT NULL,
            actor_id UUID NOT NULL,
            type TEXT NOT NULL CHECK (type IN ('follow', 'favorite', 'comment')),
            article_id UUID,
            comment_id INT,
            read BOOLEAN NOT NULL DEFAULT false,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            CHECK ((article_id IS NULL) = (type = 'follow')),
            CHECK ((comment_id IS NULL) = (type <> 'comment'))
          );
          CREATE INDEX notifications_user_created ON notifications (user_id, created_at DESC, id DESC);
          CREATE INDEX notifications_user_unread ON notifications (user_id) WHERE NOT read;
          CREATE INDEX notifications_article ON notifications (article_id);
          CREATE UNIQUE INDEX notifications_follow ON notifications (user_id, actor_id) WHERE type = 'follow';
          CREATE UNIQUE INDEX notifications_favorite ON notifications (article_id, actor_id) WHERE type = 'favorite';
          CREATE UNIQUE INDEX notifications_comment ON notifications (comment_id);`,
          down: 'DROP TABLE notifications;',
        },
        {
          name: '20261222001000-index-notifications-actor',
          sql: 'CREATE INDEX notifications_actor ON notifications (actor_id);',
          down: 'DROP INDEX notifications_actor;',
        },
      ],
    }),
  ],
};
