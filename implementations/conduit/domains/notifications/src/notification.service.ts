import type { Repository } from '@putnami/database';
import { type ArticleHeading, type ArticleService, type PageQuery, pageWindow } from 'articles';
import type { CommentService } from 'comments';
import { conduitError, type UserService } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import type { NotificationRow, NotificationsTable } from './notifications.table';

export type NotificationType = 'follow' | 'favorite' | 'comment';

/** A notification as the API shows it to the user it is for. */
export interface Notification {
  id: string;
  type: NotificationType;
  createdAt: string;
  read: boolean;
  actor: Profile;
  /** The article it is about, null for a follow. */
  article: ArticleHeading | null;
}

export interface NotificationPage {
  notifications: Notification[];
  /** All the notifications of the user, whatever the page. */
  notificationsCount: number;
  /** All the unread ones, whatever the page. */
  unreadCount: number;
}

/** A notification as its reader takes it away; `actor` is a username and `article` a slug. */
export interface ExportedNotification {
  type: NotificationType;
  createdAt: string;
  read: boolean;
  actor: string;
  article: string | null;
}

/** What happened: who acted, whom it concerns, and on what. */
interface NewNotification {
  type: NotificationType;
  userId: string;
  actorId: string;
  articleId?: string;
  commentId?: number;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Tells users who follows them, favorites their articles and comments on them. The notifications are
 * written by the listeners of the other domains, in the transaction of the change they are about.
 */
export class NotificationService {
  constructor(
    private readonly users: UserService,
    private readonly profiles: ProfileService,
    private readonly articles: ArticleService,
    comments: CommentService,
    private readonly notifications: Repository<typeof NotificationsTable>,
  ) {
    profiles.onFollow(async ({ followerId: actorId, followeeId: userId, following }) => {
      if (following) await this.notify({ type: 'follow', userId, actorId });
      else await this.notifications.deleteMany({ type: 'follow', userId, actorId });
    });
    articles.onFavorite(async ({ userId: actorId, article, favorited }) => {
      if (favorited) await this.notify({ type: 'favorite', userId: article.authorId, actorId, articleId: article.id });
      else await this.notifications.deleteMany({ type: 'favorite', actorId, articleId: article.id });
    });
    comments.onAdd(({ id, authorId, article }) =>
      this.notify({
        type: 'comment',
        userId: article.authorId,
        actorId: authorId,
        articleId: article.id,
        commentId: id,
      }),
    );
    comments.onDelete(async (commentId) => {
      await this.notifications.deleteMany({ commentId });
    });
    articles.onDelete(async (articleId) => {
      await this.notifications.deleteMany({ articleId });
    });
    // Both those the user reads and those they caused.
    users.onDelete(async (userId) => {
      await this.notifications.sql`DELETE FROM notifications WHERE user_id = ${userId} OR actor_id = ${userId}`;
    });
  }

  /** The user's notifications, newest first, without those of the users they block. */
  async list(userId: string, query: PageQuery): Promise<NotificationPage> {
    const { limit, offset } = pageWindow(query);
    const visible = await this.visibleTo(userId);
    const [rows, notificationsCount, unreadCount] = await Promise.all([
      // A repository takes a limit of 0 for no limit.
      limit === 0 ? [] : this.notifications.find(visible, { orderBy: 'createdAt DESC, id DESC', limit, offset }),
      this.notifications.count(visible),
      this.notifications.count({ ...visible, read: false }),
    ]);
    return { notifications: await this.toNotifications(rows, userId), notificationsCount, unreadCount };
  }

  /** Every notification of the user, the oldest first, those of the users they block included. */
  async exportOf(userId: string): Promise<ExportedNotification[]> {
    // A repository lists 1000 rows at most: an export has them all.
    const conn = await this.notifications.conn('read');
    const rows = await conn<Omit<NotificationRow, 'userId' | 'commentId'>[]>`
      SELECT id, type, created_at, read, actor_id, article_id FROM notifications
      WHERE user_id = ${userId} ORDER BY created_at, id
    `;
    const [actors, articles] = await Promise.all([
      this.users.usernamesOf(rows.map((row) => row.actorId)),
      this.articles.slugsOf(rows.flatMap((row) => row.articleId ?? [])),
    ]);
    return rows.flatMap((row) => {
      const actor = actors.get(row.actorId);
      if (!actor) return [];
      return [
        {
          type: row.type as NotificationType,
          createdAt: new Date(row.createdAt).toISOString(),
          read: row.read,
          actor,
          article: (row.articleId && articles.get(row.articleId)) || null,
        },
      ];
    });
  }

  async unreadCount(userId: string): Promise<number> {
    return this.notifications.count({ ...(await this.visibleTo(userId)), read: false });
  }

  /** Marks a notification as read, also when it already is; 404 when the user has no such notification. */
  async markRead(userId: string, id: string): Promise<Notification> {
    const blocked = await this.profiles.blockedIds(userId);
    const [row] = UUID.test(id)
      ? await this.notifications.sql<NotificationRow[]>`
          UPDATE notifications SET read = true
          WHERE id = ${id} AND user_id = ${userId} AND actor_id <> ALL(${blocked}::uuid[])
          RETURNING id, user_id, actor_id, type, article_id, comment_id, read, created_at
        `
      : [];
    if (!row) throw conduitError(404, 'notification', 'not found');
    const [notification] = await this.toNotifications([row], userId);
    return notification as Notification;
  }

  /** Marks as read all the notifications the user sees: those of a blocked user come back as they were. */
  async markAllRead(userId: string): Promise<void> {
    const blocked = await this.profiles.blockedIds(userId);
    await this.notifications.sql`
      UPDATE notifications SET read = true
      WHERE user_id = ${userId} AND NOT read AND actor_id <> ALL(${blocked}::uuid[])
    `;
  }

  private async visibleTo(userId: string) {
    const blocked = await this.profiles.blockedIds(userId);
    return blocked.length > 0 ? { userId, actorId: { notIn: blocked } } : { userId };
  }

  /** Nobody is notified of what they do themselves. */
  private async notify(event: NewNotification): Promise<void> {
    if (event.userId === event.actorId) return;
    // A version 7 id grows with time: it orders the notifications of one millisecond.
    await this.notifications.save({
      ...event,
      id: Bun.randomUUIDv7(),
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  private async toNotifications(rows: readonly NotificationRow[], viewerId: string): Promise<Notification[]> {
    const [actors, articles] = await Promise.all([
      this.profiles.profilesOf(
        rows.map((row) => row.actorId),
        viewerId,
      ),
      this.articles.headingsOf(rows.flatMap((row) => row.articleId ?? [])),
    ]);
    return rows.map((row) => ({
      id: row.id,
      type: row.type as NotificationType,
      createdAt: new Date(row.createdAt).toISOString(),
      read: row.read,
      actor: actors.get(row.actorId) ?? { username: 'unknown', bio: null, image: null, following: false },
      article: (row.articleId && articles.get(row.articleId)) || null,
    }));
  }
}
