import { runInTransaction } from '@putnami/database';
import type { ArticleExport, ArticleService } from '../articles';
import type { Block, BlockService } from '../blocks';
import type { Bookmark, BookmarkService } from '../bookmarks';
import type { CommentExport, CommentService } from '../comments';
import { conduitError, type User, type UserService } from '../identity';
import type { NotificationExport, NotificationService } from '../notifications';
import type { ProfileService } from '../profiles';

/** Everything a user has in the application, each list oldest first. */
export interface AccountExport {
  user: Omit<User, 'id'>;
  articles: ArticleExport[];
  comments: CommentExport[];
  favorites: string[];
  bookmarks: Bookmark[];
  following: string[];
  blocks: Block[];
  notifications: NotificationExport[];
}

interface Services {
  users: UserService;
  profiles: ProfileService;
  blocks: BlockService;
  articles: ArticleService;
  comments: CommentService;
  bookmarks: BookmarkService;
  notifications: NotificationService;
}

/** A user's whole account: its export and its deletion. */
export class AccountService {
  constructor(private readonly services: Services) {}

  async exportOf(userId: string): Promise<AccountExport> {
    const { users, profiles, blocks, articles, comments, bookmarks, notifications } = this.services;
    const user = await users.byId(userId);
    if (!user) throw conduitError(401, 'token', 'is invalid');
    const { id: _, ...own } = user;
    return {
      user: own,
      articles: await articles.exportOf(userId),
      comments: await comments.exportOf(userId),
      favorites: await articles.favoritesOf(userId),
      bookmarks: await bookmarks.exportOf(userId),
      following: await profiles.followingOf(userId),
      blocks: (await blocks.list(userId)).reverse(),
      notifications: await notifications.exportOf(userId),
    };
  }

  /** Deletes the account and all that hangs on it, once the password is confirmed. */
  async delete(userId: string, password: unknown): Promise<void> {
    const { users, profiles, blocks, articles, comments, bookmarks, notifications } = this.services;
    await users.confirmPassword(userId, password);
    await runInTransaction(async () => {
      await articles.dropUser(userId);
      await comments.dropUser(userId);
      await bookmarks.dropUser(userId);
      await notifications.dropUser(userId);
      await profiles.dropUser(userId);
      await blocks.dropUser(userId);
      await users.remove(userId);
    });
  }
}
