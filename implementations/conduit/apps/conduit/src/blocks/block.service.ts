import type { Repository } from '@putnami/database';
import { conduitError, type User, type UserService } from '../identity';
import { inTransaction } from '../lib/transaction';
import type { BlocksTable } from './blocks.table';

/** A blocked user, seen by the one who blocked them. */
export interface Block {
  username: string;
  createdAt: string;
}

export interface BlockList {
  blocks: Block[];
  blocksCount: number;
}

/** A user who has just blocked another. */
export interface NewBlock {
  blockerId: string;
  blockedId: string;
}

/** Called with each new block, in its transaction. */
export type BlockListener = (block: NewBlock) => Promise<void>;

/** Who blocked whom. The services of the other domains ask it what to refuse and what to hide. */
export class BlockService {
  private readonly blockListeners: BlockListener[] = [];

  constructor(
    private readonly users: UserService,
    private readonly blocks: Repository<typeof BlocksTable>,
  ) {
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Subscribes to new blocks. */
  onBlock(listener: BlockListener): void {
    this.blockListeners.push(listener);
  }

  /** Blocks a user; blocking twice keeps the first block. 404 when the user is unknown, 422 for oneself. */
  async block(blockerId: string, username: string): Promise<Block> {
    const user = await this.userNamed(username);
    if (user.id === blockerId) throw conduitError(422, 'username', "can't be yourself");
    const pair = { blockerId, blockedId: user.id };
    return inTransaction(async () => {
      await this.users.hold(blockerId, user.id);
      await this.lockPair(blockerId, user.id);
      const conn = await this.blocks.conn();
      // The clock of the database counts microseconds: it orders the blocks of one millisecond.
      const added = await conn`
        INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES (${blockerId}, ${user.id}, clock_timestamp())
        ON CONFLICT DO NOTHING RETURNING blocked_id
      `;
      if (added.length > 0) for (const listener of this.blockListeners) await listener(pair);
      const row = await this.blocks.get(pair);
      return { username: user.username, createdAt: new Date(row?.createdAt ?? Date.now()).toISOString() };
    });
  }

  /** Removes a block, also when there is none. 404 when the user is unknown. */
  async unblock(blockerId: string, username: string): Promise<void> {
    const user = await this.userNamed(username);
    await this.blocks.delete({ blockerId, blockedId: user.id });
  }

  /** The users this one blocked, newest block first. */
  async list(blockerId: string): Promise<BlockList> {
    const rows = await this.blocks.find({ blockerId }, { orderBy: 'createdAt DESC' });
    const users = await this.users.byIds(rows.map((row) => row.blockedId));
    const names = new Map(users.map((user) => [user.id, user.username]));
    const blocks = rows.map((row) => ({
      username: names.get(row.blockedId) ?? 'unknown',
      createdAt: new Date(row.createdAt).toISOString(),
    }));
    return { blocks, blocksCount: blocks.length };
  }

  /** Every block of a user, oldest first. */
  async all(blockerId: string): Promise<Block[]> {
    const conn = await this.blocks.conn('read');
    const rows = await conn<{ blockedId: string; createdAt: string }[]>`
      SELECT blocked_id, created_at FROM blocks WHERE blocker_id = ${blockerId} ORDER BY created_at, blocked_id
    `;
    const names = await this.users.usernamesOf(rows.map((row) => row.blockedId));
    return rows.flatMap((row) => {
      const username = names.get(row.blockedId);
      return username === undefined ? [] : [{ username, createdAt: new Date(row.createdAt).toISOString() }];
    });
  }

  async hasBlocked(blockerId: string, userId: string): Promise<boolean> {
    return this.blocks.exists({ blockerId, blockedId: userId });
  }

  /** The ids of the users the viewer blocked: what they write is hidden from the viewer. None when signed out. */
  async blockedIds(viewerId: string | undefined): Promise<string[]> {
    if (!viewerId) return [];
    return (await this.blocks.find({ blockerId: viewerId })).map((row) => row.blockedId);
  }

  /**
   * Makes the blocks and follows between two users wait for each other until the end of the transaction, so that a
   * follow made during a block does not outlive it.
   */
  async lockPair(a: string, b: string): Promise<void> {
    const conn = await this.blocks.conn();
    await conn`SELECT pg_advisory_xact_lock(hashtextextended(${[a, b].sort().join(' ')}, 0))`;
  }

  /** Removes the blocks of a deleted user, and those others put on them. */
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
