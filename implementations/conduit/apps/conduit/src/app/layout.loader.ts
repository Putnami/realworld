import { loader } from '@putnami/web';
import { viewerId } from '../http/request';
import { UserService } from '../identity';
import type { LayoutData } from '../lib/view';
import { NotificationService } from '../notifications';

export default loader()
  .inject({ users: UserService, notifications: NotificationService })
  .handle(async ({ users, notifications }, ctx): Promise<LayoutData> => {
    const id = viewerId(ctx);
    const user = id ? await users.byId(id) : undefined;
    if (!user) return { user: null, unreadCount: 0 };
    return {
      user: { username: user.username, email: user.email, bio: user.bio, image: user.image },
      unreadCount: await notifications.unreadCount(user.id),
    };
  });
