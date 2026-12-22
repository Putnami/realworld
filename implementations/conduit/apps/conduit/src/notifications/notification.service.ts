import type { Repository } from '@putnami/database';
import type { ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import type { CommentService } from '../comments';
import { conduitError, type UserService } from '../identity';
import { type Paging, pagingOf } from '../lib/paging';
import type { Profile, ProfileService } from '../profiles';
import type { NotificationRow, NotificationsTable } from './notifications.table';

/** A notification, seen by the user it is for. */
export interface Notification {
  id: string;
  type: NotificationRow['type'];
  createdAt: string;
  read: boolean;
  /** Who acted, as they are today. */
  actor: Profile;
  /** The article concerned; null for a follow. */
  article: { slug: string; title: string } | null;
}

/** A notification as its user takes it away: a username, and the slug of the article or null. */
export interface OwnNotification extends Pick<Notification, 'type' | 'createdAt' | 'read'> {
  actor: string;
  article: string | null;
}

export interface NotificationPage {
  notifications: Notification[];
  /** All the user's notifications, whatever the page. */
  notificationsCount: number;
  /** All the user's unread notifications, whatever the page. */
  unreadCount: number;
}

type Event = Pick<NotificationRow, 'userId' | 'actorId' | 'type'> & { articleId?: string; commentId?: number };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Tells users about the follows, favorites and comments of others, in the transaction of the change itself. The
 * notifications of the users someone blocked are kept as they are, and out of their reach until the block ends.
 */
export class NotificationService {
  constructor(
    private readonly users: UserService,
    private readonly profiles: ProfileService,
    private readonly articles: ArticleService,
    comments: CommentService,
    private readonly blocks: BlockService,
    private readonly notifications: Repository<typeof NotificationsTable>,
  ) {
    // The articles, whose service subscribed first, are gone by then: no notification about them comes after.
    users.onDelete(async (userId) => {
      const conn = await this.notifications.conn();
      await conn`DELETE FROM notifications WHERE user_id = ${userId} OR actor_id = ${userId}`;
    });
    profiles.onFollowChange(async ({ followerId, followeeId, following }) => {
      const event = { type: 'follow', userId: followeeId, actorId: followerId } as const;
      if (following) await this.notify(event);
      else await this.notifications.deleteMany(event);
    });
    articles.onFavoriteChange(async ({ userId, article, favorited }) => {
      const event = { type: 'favorite', userId: article.authorId, actorId: userId, articleId: article.id } as const;
      if (favorited) await this.notify(event);
      else await this.notifications.deleteMany(event);
    });
    articles.onDelete(async (articleId) => {
      await this.notifications.deleteMany({ articleId });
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
  }

  /** The user's notifications, newest first. */
  async list(userId: string, query: Paging): Promise<NotificationPage> {
    const { limit, offset } = pagingOf(query);
    const visible = await this.visibleTo(userId);
    const [rows, notificationsCount, unreadCount] = await Promise.all([
      // `find` reads a limit of 0 as no limit.
      limit === 0 ? [] : this.notifications.find(visible, { orderBy: 'createdAt DESC, id DESC', limit, offset }),
      this.notifications.count(visible),
      this.notifications.count({ ...visible, read: false }),
    ]);
    return { notifications: await this.toNotifications(rows, userId), notificationsCount, unreadCount };
  }

  /** Every notification of a user, oldest first, also those of the users they blocked. */
  async all(userId: string): Promise<OwnNotification[]> {
    const conn = await this.notifications.conn('read');
    const rows = await conn<Omit<NotificationRow, 'id' | 'userId' | 'commentId'>[]>`
      SELECT actor_id, type, article_id, read, created_at FROM notifications
      WHERE user_id = ${userId} ORDER BY created_at, id
    `;
    const [actors, slugs] = await Promise.all([
      this.users.usernamesOf(rows.map((row) => row.actorId)),
      this.articles.slugsOf(rows.flatMap((row) => row.articleId ?? [])),
    ]);
    return rows.flatMap(({ type, createdAt, read, actorId, articleId }) => {
      const actor = actors.get(actorId);
      const article = articleId ? slugs.get(articleId) : null;
      if (actor === undefined || article === undefined) return [];
      return [{ type, createdAt: new Date(createdAt).toISOString(), read, actor, article }];
    });
  }

  async unreadCount(userId: string): Promise<number> {
    return this.notifications.count({ ...(await this.visibleTo(userId)), read: false });
  }

  /** Marks a notification as read, also when it already is. 404 when the user has no such notification. */
  async markRead(userId: string, id: string): Promise<Notification> {
    const row = UUID.test(id) ? await this.notifications.findOne({ id, userId }) : undefined;
    if (!row || (await this.blocks.hasBlocked(userId, row.actorId)))
      throw conduitError(404, 'notification', 'not found');
    const conn = await this.notifications.conn();
    await conn`UPDATE notifications SET read = true WHERE id = ${row.id} AND NOT read`;
    const [notification] = await this.toNotifications([{ ...row, read: true }], userId);
    if (!notification) throw conduitError(404, 'notification', 'not found');
    return notification;
  }

  async markAllRead(userId: string): Promise<void> {
    const blocked = await this.blocks.blockedIds(userId);
    const conn = await this.notifications.conn();
    await conn`
      UPDATE notifications SET read = true
      WHERE user_id = ${userId} AND NOT read AND actor_id <> ALL(${blocked}::uuid[])
    `;
  }

  /** The filter of the notifications a user sees: theirs, but those of the users they blocked. */
  private async visibleTo(userId: string): Promise<{ userId: string; actorId?: { notIn: string[] } }> {
    const blocked = await this.blocks.blockedIds(userId);
    return blocked.length > 0 ? { userId, actorId: { notIn: blocked } } : { userId };
  }

  /** Records an event, unless the user is the one who acted. */
  private async notify(event: Event): Promise<void> {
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
      this.articles.titlesOf(rows.flatMap((row) => row.articleId ?? [])),
    ]);
    return rows.flatMap((row) => {
      const actor = actors.get(row.actorId);
      const article = row.articleId ? articles.get(row.articleId) : null;
      // The article was deleted since the rows were read, and its notifications with it.
      if (!actor || article === undefined) return [];
      return [{ id: row.id, type: row.type, createdAt: row.createdAt, read: row.read, actor, article }];
    });
  }
}
