import type { Repository } from '@putnami/database';
import type { ArticleRef, ArticleService, ArticleTitle } from '../articles';
import type { BlockService } from '../blocks';
import type { CommentService } from '../comments';
import { conduitError, type UserService } from '../identity';
import type { Profile, ProfileService } from '../profiles';
import type { NotificationRow, NotificationsTable } from './notifications.table';

export type NotificationType = 'follow' | 'favorite' | 'comment';

export interface Notification {
  id: string;
  type: NotificationType;
  createdAt: string;
  read: boolean;
  /** Who acted, seen by the user who reads the notification. */
  actor: Profile;
  /** The article it is about; null for a follow. */
  article: ArticleTitle | null;
}

/** A notification as its reader exports it: the username of its actor and the slug of its article, if any. */
export interface NotificationExport {
  type: NotificationType;
  createdAt: string;
  read: boolean;
  actor: string;
  article: string | null;
}

export interface NotificationPage {
  notifications: Notification[];
  /** All the notifications the user sees, whatever the page. */
  notificationsCount: number;
  unreadCount: number;
}

const DEFAULT_LIMIT = 20;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/**
 * Tells users who follows them, favorites their articles and comments on them. The notifications of a blocked user
 * are kept, out of reach: they come back, read or not as they were, when the user is unblocked.
 */
export class NotificationService {
  constructor(
    users: UserService,
    private readonly articles: ArticleService,
    comments: CommentService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
    private readonly notifications: Repository<typeof NotificationsTable>,
  ) {
    profiles.onFollow((followerId, followeeId) => this.add('follow', followeeId, followerId));
    profiles.onUnfollow((followerId, followeeId) => this.dropFollow(followerId, followeeId));
    articles.onFavorite((userId, article) => this.add('favorite', article.authorId, userId, article));
    articles.onUnfavorite((userId, article) => this.dropFavorite(userId, article.id));
    articles.onDelete((articleId) => this.dropArticle(articleId));
    comments.onAdd((comment, article) => this.add('comment', article.authorId, comment.authorId, article, comment.id));
    comments.onDelete((commentId) => this.dropComment(commentId));
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** The user's notifications, newest first. */
  async list(userId: string, query: { limit?: number; offset?: number }): Promise<NotificationPage> {
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const hidden = await this.blocks.hiddenFrom(userId);
    const conn = await this.notifications.conn('read');
    const rows = await conn<NotificationRow[]>`
      SELECT id, user_id, actor_id, type, article_id, comment_id, read, created_at FROM notifications
      WHERE user_id = ${userId} AND actor_id::text <> ALL(${hidden}::text[])
      ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}
    `;
    const [counts] = await conn<{ total: number; unread: number }[]>`
      SELECT count(*)::int AS total, (count(*) FILTER (WHERE NOT read))::int AS unread
      FROM notifications WHERE user_id = ${userId} AND actor_id::text <> ALL(${hidden}::text[])
    `;
    return {
      notifications: await this.toNotifications(rows, userId),
      notificationsCount: counts?.total ?? 0,
      unreadCount: counts?.unread ?? 0,
    };
  }

  /** All the notifications of a user, oldest first, also those of the users they block. */
  async exportOf(userId: string): Promise<NotificationExport[]> {
    const conn = await this.notifications.conn('read');
    const rows = await conn<NotificationRow[]>`
      SELECT id, user_id, actor_id, type, article_id, comment_id, read, created_at FROM notifications
      WHERE user_id = ${userId} ORDER BY created_at, id
    `;
    return (await this.toNotifications(rows)).map(({ type, createdAt, read, actor, article }) => ({
      type,
      createdAt,
      read,
      actor: actor.username,
      article: article?.slug ?? null,
    }));
  }

  async unreadCount(userId: string): Promise<number> {
    const hidden = await this.blocks.hiddenFrom(userId);
    const conn = await this.notifications.conn('read');
    const [row] = await conn<{ unread: number }[]>`
      SELECT count(*)::int AS unread FROM notifications
      WHERE user_id = ${userId} AND NOT read AND actor_id::text <> ALL(${hidden}::text[])
    `;
    return row?.unread ?? 0;
  }

  /** Marks a notification as read, also when it already is; 404 when the user sees no such notification. */
  async markRead(userId: string, id: string): Promise<Notification> {
    const hidden = await this.blocks.hiddenFrom(userId);
    const conn = await this.notifications.conn();
    const rows = UUID.test(id)
      ? await conn<NotificationRow[]>`
          UPDATE notifications SET read = true
          WHERE id = ${id} AND user_id = ${userId} AND actor_id::text <> ALL(${hidden}::text[])
          RETURNING id, user_id, actor_id, type, article_id, comment_id, read, created_at
        `
      : [];
    const [notification] = await this.toNotifications(rows, userId);
    if (!notification) throw conduitError(404, 'notification', 'not found');
    return notification;
  }

  /** Marks as read all the notifications the user sees. */
  async markAllRead(userId: string): Promise<void> {
    const hidden = await this.blocks.hiddenFrom(userId);
    const conn = await this.notifications.conn();
    await conn`
      UPDATE notifications SET read = true
      WHERE user_id = ${userId} AND NOT read AND actor_id::text <> ALL(${hidden}::text[])
    `;
  }

  /** Notifies a user once per event, and never of what they do themselves. */
  private async add(
    type: NotificationType,
    userId: string,
    actorId: string,
    article?: ArticleRef,
    commentId?: number,
  ): Promise<void> {
    if (userId === actorId) return;
    const conn = await this.notifications.conn();
    await conn`
      INSERT INTO notifications (id, user_id, actor_id, type, article_id, comment_id)
      VALUES (${crypto.randomUUID()}, ${userId}, ${actorId}, ${type}, ${article?.id ?? null}, ${commentId ?? null})
      ON CONFLICT DO NOTHING
    `;
  }

  private async dropFollow(followerId: string, followeeId: string): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`
      DELETE FROM notifications WHERE type = 'follow' AND user_id = ${followeeId} AND actor_id = ${followerId}
    `;
  }

  private async dropFavorite(userId: string, articleId: string): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`
      DELETE FROM notifications WHERE type = 'favorite' AND article_id = ${articleId} AND actor_id = ${userId}
    `;
  }

  private async dropComment(commentId: number): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`DELETE FROM notifications WHERE comment_id = ${commentId}`;
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`DELETE FROM notifications WHERE article_id = ${articleId}`;
  }

  private async dropUser(userId: string): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`DELETE FROM notifications WHERE user_id = ${userId} OR actor_id = ${userId}`;
  }

  private async toNotifications(rows: readonly NotificationRow[], viewerId?: string): Promise<Notification[]> {
    if (rows.length === 0) return [];
    const [actors, titles] = await Promise.all([
      this.profiles.profilesOf(
        rows.map((row) => row.actorId),
        viewerId,
      ),
      this.articles.titlesByIds(rows.flatMap((row) => row.articleId ?? [])),
    ]);
    return rows.map((row) => ({
      id: row.id,
      type: row.type as NotificationType,
      createdAt: new Date(row.createdAt).toISOString(),
      read: row.read,
      actor: actors.get(row.actorId) ?? { username: 'unknown', bio: null, image: null, following: false },
      article: (row.articleId && titles.get(row.articleId)) || null,
    }));
  }
}
