import type { ArticleService, OwnArticle } from '../articles';
import type { Block, BlockService } from '../blocks';
import type { Bookmark, BookmarkService } from '../bookmarks';
import type { CommentService, OwnComment } from '../comments';
import type { User, UserService } from '../identity';
import type { NotificationService, OwnNotification } from '../notifications';
import type { ProfileService } from '../profiles';

/** Everything a user has in the application, each list complete and oldest first. */
export interface AccountExport {
  user: Omit<User, 'id'>;
  articles: OwnArticle[];
  comments: OwnComment[];
  /** The slugs of the articles the user favorited. */
  favorites: string[];
  bookmarks: Bookmark[];
  /** The usernames the user follows. */
  following: string[];
  blocks: Block[];
  notifications: OwnNotification[];
}

/** Gathers what each domain keeps of a user, also what a block hides from them. */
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

  /** The export of a user, or undefined when the user no longer exists. */
  async export(userId: string): Promise<AccountExport | undefined> {
    const user = await this.users.byId(userId);
    if (!user) return undefined;
    const [articles, comments, favorites, bookmarks, following, blocks, notifications] = await Promise.all([
      this.articles.allBy(userId),
      this.comments.allBy(userId),
      this.articles.favoriteSlugs(userId),
      this.bookmarks.all(userId),
      this.profiles.followedUsernames(userId),
      this.blocks.all(userId),
      this.notifications.all(userId),
    ]);
    const { username, email, bio, image } = user;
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
