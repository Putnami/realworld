import type { Repository } from '@putnami/database';
import type { ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import type { CommentService } from '../comments';
import { conduitError } from '../identity';
import type { Profile, ProfileService } from '../profiles';
import type { NotificationRow, NotificationsTable } from './notifications.table';

export type NotificationType = 'follow' | 'favorite' | 'comment';

export interface Notification {
  id: string;
  type: NotificationType;
  createdAt: string;
  read: boolean;
  actor: Profile;
  article: { slug: string; title: string } | null;
}

/** A notification as its user exports it: who acted, and the slug of the article. */
export interface NotificationExport {
  type: NotificationType;
  createdAt: string;
  read: boolean;
  actor: string;
  article: string | null;
}

export interface NotificationPage {
  notifications: Notification[];
  notificationsCount: number;
  unreadCount: number;
}

type Fact = Pick<NotificationRow, 'userId' | 'type' | 'actorId'> & { articleId?: string; commentId?: string };

const DEFAULT_LIMIT = 20;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/** Tells users what happens around them: who follows them, favorites and comments their articles. */
export class NotificationService {
  constructor(
    private readonly profiles: ProfileService,
    private readonly articles: ArticleService,
    comments: CommentService,
    private readonly blocks: BlockService,
    private readonly notifications: Repository<typeof NotificationsTable>,
  ) {
    profiles.onFollow((actorId, userId) => this.notify({ userId, actorId, type: 'follow' }));
    profiles.onUnfollow((actorId, userId) => this.drop({ userId, actorId, type: 'follow' }));
    articles.onFavorite((actorId, article) =>
      this.notify({ userId: article.authorId, actorId, type: 'favorite', articleId: article.id }),
    );
    articles.onUnfavorite((actorId, article) =>
      this.drop({ userId: article.authorId, actorId, type: 'favorite', articleId: article.id }),
    );
    articles.onDelete((articleId) => this.drop({ articleId }));
    comments.onAdd((actorId, commentId, article) =>
      this.notify({
        userId: article.authorId,
        actorId,
        type: 'comment',
        articleId: article.id,
        commentId: String(commentId),
      }),
    );
    comments.onDelete((commentId) => this.drop({ commentId: String(commentId) }));
  }

  /** The user's notifications, newest first. */
  async list(userId: string, query: { limit?: number; offset?: number }): Promise<NotificationPage> {
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const hidden = await this.blocks.blockedIds(userId);
    const [rows, notificationsCount, unreadCount] = await Promise.all([
      this.notifications.find(
        { userId, ...(hidden.length > 0 && { actorId: { notIn: hidden } }) },
        { orderBy: 'createdAt DESC', limit, offset },
      ),
      this.count(userId, false),
      this.unreadCount(userId),
    ]);
    return { notifications: await this.toNotifications(rows, userId), notificationsCount, unreadCount };
  }

  unreadCount(userId: string): Promise<number> {
    return this.count(userId, true);
  }

  /** Marks one as read; 404 when the user has no such notification. */
  async markRead(userId: string, id: string): Promise<Notification> {
    const row = UUID.test(id) ? await this.notifications.findOne({ id, userId }) : undefined;
    if (!row) throw conduitError(404, 'notification', 'not found');
    if (!row.read) await this.notifications.save({ ...row, read: true });
    const [notification] = await this.toNotifications([{ ...row, read: true }], userId);
    return notification as Notification;
  }

  async markAllRead(userId: string): Promise<void> {
    const conn = await this.notifications.conn();
    await conn`UPDATE notifications SET read = true WHERE user_id = ${userId} AND NOT read`;
  }

  /** All the user's notifications, oldest first. */
  async exportOf(userId: string): Promise<NotificationExport[]> {
    const rows = await this.notifications.find({ userId }, { orderBy: 'createdAt ASC' });
    return (await this.toNotifications(rows, userId)).map(({ type, createdAt, read, actor, article }) => ({
      type,
      createdAt,
      read,
      actor: actor.username,
      article: article?.slug ?? null,
    }));
  }

  /** Drops the notifications of a user, and those they caused. */
  async dropUser(userId: string): Promise<void> {
    await this.notifications.deleteMany({ userId });
    await this.notifications.deleteMany({ actorId: userId });
  }

  private async notify(fact: Fact): Promise<void> {
    if (fact.userId === fact.actorId) return;
    await this.notifications.save({
      id: crypto.randomUUID(),
      articleId: null,
      commentId: null,
      ...fact,
      read: false,
      createdAt: new Date().toISOString(),
    });
  }

  private async drop(filter: Partial<Fact>): Promise<void> {
    await this.notifications.deleteMany(filter);
  }

  private async count(userId: string, unreadOnly: boolean): Promise<number> {
    const hidden = await this.blocks.blockedIds(userId);
    const conn = await this.notifications.conn('read');
    const [row] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM notifications
      WHERE user_id = ${userId} AND (NOT ${unreadOnly} OR NOT read) AND NOT (actor_id::text = ANY(${hidden}::text[]))
    `;
    return row?.count ?? 0;
  }

  private async toNotifications(rows: readonly NotificationRow[], viewerId: string): Promise<Notification[]> {
    const [actors, articles] = await Promise.all([
      this.profiles.profilesOf(
        rows.map((row) => row.actorId),
        viewerId,
      ),
      this.articles.headings(rows.flatMap((row) => (row.articleId ? [row.articleId] : []))),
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
