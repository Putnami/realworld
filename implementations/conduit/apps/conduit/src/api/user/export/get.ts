import { endpoint, UnauthorizedException } from '@putnami/application';
import { ArticleService } from 'articles';
import { BookmarkService } from 'bookmarks';
import { CommentService } from 'comments';
import { UserService } from 'identity';
import { NotificationService } from 'notifications';
import { ProfileService } from 'profiles';
import { signedInId } from '../../../http/request';

/** Everything the user has in the application: a domain that keeps something of the user adds it here. */
export default endpoint()
  .secure()
  .inject({
    users: UserService,
    profiles: ProfileService,
    articles: ArticleService,
    comments: CommentService,
    bookmarks: BookmarkService,
    notifications: NotificationService,
  })
  .handle(async (ctx) => {
    const { deps } = ctx;
    const id = signedInId(ctx);
    const user = await deps.users.byId(id);
    if (!user) throw new UnauthorizedException();
    const [written, comments, bookmarks, profiles, notifications] = await Promise.all([
      deps.articles.exportOf(id),
      deps.comments.exportOf(id),
      deps.bookmarks.exportOf(id),
      deps.profiles.exportOf(id),
      deps.notifications.exportOf(id),
    ]);
    return {
      export: {
        user: { username: user.username, email: user.email, bio: user.bio, image: user.image },
        ...written,
        comments,
        bookmarks,
        ...profiles,
        notifications,
      },
    };
  });
