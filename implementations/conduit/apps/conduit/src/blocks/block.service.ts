import type { Repository } from '@putnami/database';
import { conduitError, type User, type UserService } from '../identity';
import { atomically } from '../lib/transaction';
import type { BlocksTable } from './blocks.table';

/** A blocked user, and since when. */
export interface Block {
  username: string;
  createdAt: string;
}

export interface BlockPage {
  blocks: Block[];
  blocksCount: number;
}

/** Called with the ids of a user and of the one they block. */
export type BlockListener = (blockerId: string, blockedId: string) => Promise<void>;

/** Who blocks whom. The other domains ask it what to refuse and what to leave out. */
export class BlockService {
  private readonly blockListeners: BlockListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly blocks: Repository<typeof BlocksTable>,
  ) {
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to blocks, also to those of a user who is already blocked. */
  onBlock(listener: BlockListener): void {
    this.blockListeners.push(listener);
  }

  /** Blocks a user; blocking twice keeps the first block. 404 when the user is unknown, 422 for oneself. */
  async block(userId: string, username: string): Promise<Block> {
    const user = await this.userNamed(username);
    if (user.id === userId) throw conduitError(422, 'username', "can't be yourself");
    await atomically(async () => {
      const conn = await this.blocks.conn();
      await conn`
        INSERT INTO blocks (blocker_id, blocked_id) VALUES (${userId}, ${user.id}) ON CONFLICT DO NOTHING
      `;
      for (const listener of this.blockListeners) await listener(userId, user.id);
    });
    const [row] = await this.blocks.find({ blockerId: userId, blockedId: user.id });
    return { username: user.username, createdAt: new Date(row?.createdAt ?? Date.now()).toISOString() };
  }

  /** Unblocks a user, also when they are not blocked. 404 when the user is unknown. */
  async unblock(userId: string, username: string): Promise<void> {
    const user = await this.userNamed(username);
    await this.blocks.delete({ blockerId: userId, blockedId: user.id });
  }

  /** The users this user blocks, the newest block first. */
  async list(userId: string): Promise<BlockPage> {
    const rows = await this.blocks.find({ blockerId: userId }, { orderBy: 'createdAt DESC' });
    const users = new Map((await this.users.byIds(rows.map((row) => row.blockedId))).map((user) => [user.id, user]));
    const blocks = rows.map((row) => ({
      username: users.get(row.blockedId)?.username ?? 'unknown',
      createdAt: new Date(row.createdAt).toISOString(),
    }));
    return { blocks, blocksCount: blocks.length };
  }

  /** All the users this user blocks, the oldest block first. */
  async exportOf(userId: string): Promise<Block[]> {
    const conn = await this.blocks.conn('read');
    const rows = await conn<{ blockedId: string; createdAt: string }[]>`
      SELECT blocked_id, created_at FROM blocks WHERE blocker_id = ${userId} ORDER BY created_at, blocked_id
    `;
    const users = await this.users.byIds(rows.map((row) => row.blockedId));
    const names = new Map(users.map((user) => [user.id, user.username]));
    return rows.map((row) => ({
      username: names.get(row.blockedId) ?? 'unknown',
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  async isBlocking(blockerId: string, blockedId: string): Promise<boolean> {
    return this.blocks.exists({ blockerId, blockedId });
  }

  /** The same for a username; false when unknown. */
  async isBlockingUser(blockerId: string, username: string): Promise<boolean> {
    const user = await this.users.byUsername(username);
    return user !== undefined && this.isBlocking(blockerId, user.id);
  }

  /** The ids of the users whose writing a viewer does not see; none for a signed-out visitor. */
  async hiddenFrom(viewerId: string | undefined): Promise<string[]> {
    if (viewerId === undefined) return [];
    return (await this.blocks.find({ blockerId: viewerId })).map((row) => row.blockedId);
  }

  private async dropUser(userId: string): Promise<void> {
    const conn = await this.blocks.conn();
    await conn`DELETE FROM blocks WHERE blocker_id = ${userId} OR blocked_id = ${userId}`;
  }

  private async userNamed(username: string): Promise<User> {
    const user = await this.users.byUsername(username);
    if (!user) throw conduitError(404, 'profile', 'not found');
    return user;
  }
}
