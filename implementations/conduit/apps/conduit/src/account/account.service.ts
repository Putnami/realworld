import type { ArticleExport, ArticleService } from '../articles';
import type { Block, BlockService } from '../blocks';
import type { Bookmark, BookmarkService } from '../bookmarks';
import type { CommentExport, CommentService } from '../comments';
import { conduitError, type User, type UserService } from '../identity';
import type { NotificationExport, NotificationService } from '../notifications';
import type { ProfileService } from '../profiles';

/** Everything a user has in the application; each list is complete, oldest first. */
export interface AccountExport {
  user: Omit<User, 'id'>;
  articles: ArticleExport[];
  comments: CommentExport[];
  /** The slugs of the articles the user favorited. */
  favorites: string[];
  bookmarks: Bookmark[];
  /** The usernames of the users the user follows. */
  following: string[];
  blocks: Block[];
  notifications: NotificationExport[];
}

/** Gathers what the domains keep of a user, also what a block hides from them. */
export class AccountService {
  constructor(
    private readonly users: UserService,
    private readonly articles: ArticleService,
    private readonly comments: CommentService,
    private readonly bookmarks: BookmarkService,
    private readonly profiles: ProfileService,
    private readonly blocks: BlockService,
    private readonly notifications: NotificationService,
  ) {}

  async export(userId: string): Promise<AccountExport> {
    const user = await this.users.byId(userId);
    if (!user) throw conduitError(401, 'token', 'is invalid');
    const { username, email, bio, image } = user;
    const [articles, comments, favorites, bookmarks, following, blocks, notifications] = await Promise.all([
      this.articles.exportOf(userId),
      this.comments.exportOf(userId),
      this.articles.exportFavoritesOf(userId),
      this.bookmarks.exportOf(userId),
      this.profiles.exportOf(userId),
      this.blocks.exportOf(userId),
      this.notifications.exportOf(userId),
    ]);
    return {
      user: { username, email, bio, image },
      articles,
      comments,
      favorites,
      bookmarks,
      following,
      blocks,
      notifications,
    };
  }
}
