import { loader } from '@putnami/web';
import { viewerId } from '../http/request';
import { UserService } from '../identity';
import type { SessionUser } from '../lib/view';
import { NotificationService } from '../notifications';

export default loader()
  .inject({ users: UserService, notifications: NotificationService })
  .handle(async ({ users, notifications }, ctx): Promise<{ user: SessionUser | null; unread: number }> => {
    const id = viewerId(ctx);
    const user = id ? await users.byId(id) : undefined;
    if (!user) return { user: null, unread: 0 };
    return {
      user: { username: user.username, email: user.email, bio: user.bio, image: user.image },
      unread: await notifications.unreadCount(user.id),
    };
  });
