import { loader } from '@putnami/web';
import { requireViewer } from '../../auth/session';
import { UserService } from '../../users/users.service';

export interface SettingsData {
  username: string;
  email: string;
  bio: string;
  image: string;
}

/** The signed-in user's settings; a visitor goes to the login page. */
export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx): Promise<SettingsData> => {
    const user = await users.require(requireViewer(ctx));
    return { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' };
  });
