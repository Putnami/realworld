import { loader } from '@putnami/web';
import { UserService } from 'identity';
import { NotificationService } from 'notifications';
import { viewerId } from '../http/request';
import type { LayoutData } from '../lib/view';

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
