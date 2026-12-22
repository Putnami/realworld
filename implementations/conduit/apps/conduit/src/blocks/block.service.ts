import type { Repository } from '@putnami/database';
import { conduitError, type User, type UserService } from '../identity';
import type { BlocksTable } from './blocks.table';

export interface Block {
  username: string;
  createdAt: string;
}

/** Called with the ids of the user who blocked and of the user they blocked. */
export type BlockListener = (blockerId: string, blockedId: string) => Promise<void>;

/** Whom a user blocked. */
export class BlockService {
  private readonly blockListeners: BlockListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly blocks: Repository<typeof BlocksTable>,
  ) {}

  /** Subscribes to new blocks. */
  onBlock(listener: BlockListener): void {
    this.blockListeners.push(listener);
  }

  /** Blocks a user; blocking twice keeps the first block. 404 when the user is unknown. */
  async block(userId: string, username: string): Promise<Block> {
    const user = await this.userNamed(username);
    if (user.id === userId) throw conduitError(422, 'username', "can't be yourself");
    const existing = await this.blocks.get({ blockerId: userId, blockedId: user.id });
    if (existing) return { username, createdAt: new Date(existing.createdAt).toISOString() };
    const createdAt = new Date().toISOString();
    await this.blocks.save({ blockerId: userId, blockedId: user.id, createdAt });
    await Promise.all(this.blockListeners.map((listener) => listener(userId, user.id)));
    return { username, createdAt };
  }

  /** Removes a block, also when there is none. 404 when the user is unknown. */
  async unblock(userId: string, username: string): Promise<void> {
    const user = await this.userNamed(username);
    await this.blocks.delete({ blockerId: userId, blockedId: user.id });
  }

  /** The user's blocks, newest first. */
  async list(userId: string): Promise<Block[]> {
    const rows = await this.blocks.find({ blockerId: userId }, { orderBy: 'createdAt DESC' });
    const users = new Map((await this.users.byIds(rows.map((row) => row.blockedId))).map((user) => [user.id, user]));
    return rows.map((row) => ({
      username: users.get(row.blockedId)?.username ?? 'unknown',
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  /** The ids of the users this one blocked; none for a signed-out visitor. */
  async blockedIds(userId: string | undefined): Promise<string[]> {
    if (!userId) return [];
    return (await this.blocks.find({ blockerId: userId })).map((row) => row.blockedId);
  }

  /** Drops the blocks of a user, and those others put on them. */
  async dropUser(userId: string): Promise<void> {
    await this.blocks.deleteMany({ blockerId: userId });
    await this.blocks.deleteMany({ blockedId: userId });
  }

  isBlocked(blockerId: string, userId: string): Promise<boolean> {
    return this.blocks.exists({ blockerId, blockedId: userId });
  }

  private async userNamed(username: string): Promise<User> {
    const user = await this.users.byUsername(username);
    if (!user) throw conduitError(404, 'profile', 'not found');
    return user;
  }
}
