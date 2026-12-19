import type { InferTable } from '@putnami/database';
import { Column, Int, Key, Optional, Repository, sqlSourceInline, Table } from '@putnami/database';

/** The users table: accounts, with their public profile (username, bio, image). */
export const UsersTable = Table('users', {
  id: Key(Int),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
});

export type UserRow = InferTable<typeof UsersTable>;

/** The follows table: who follows whom. */
export const FollowsTable = Table('follows', {
  followerId: Key(Int),
  followeeId: Key(Int),
});

export class UsersRepository extends Repository<typeof UsersTable> {
  constructor() {
    super(UsersTable);
  }

  async insert(user: { username: string; email: string; passwordHash: string }): Promise<UserRow> {
    const [row] = await this.sql<UserRow[]>`
      INSERT INTO users (username, email, password_hash) VALUES (${user.username}, ${user.email}, ${user.passwordHash})
      RETURNING *`;
    return row as UserRow;
  }

  async findByEmail(email: string): Promise<UserRow | undefined> {
    const sql = await this.conn('read');
    const [row] = await sql<UserRow[]>`SELECT * FROM users WHERE lower(email) = lower(${email})`;
    return row;
  }

  async findByUsername(username: string): Promise<UserRow | undefined> {
    return this.findOne({ username });
  }

  async update(id: number, changes: Partial<Omit<UserRow, 'id'>>): Promise<UserRow> {
    const fields = Object.keys(changes) as (keyof typeof changes)[];
    if (fields.length === 0) return (await this.get({ id })) as UserRow;
    const [row] = await this.sql<
      UserRow[]
    >`UPDATE users SET ${this.sql(changes, ...fields)} WHERE id = ${id} RETURNING *`;
    return row as UserRow;
  }

  async isFollowing(followerId: number | undefined, followeeId: number): Promise<boolean> {
    if (followerId === undefined) return false;
    const sql = await this.conn('read');
    const rows = await sql`SELECT 1 FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
    return rows.length > 0;
  }

  async follow(followerId: number, followeeId: number): Promise<void> {
    await this
      .sql`INSERT INTO follows (follower_id, followee_id) VALUES (${followerId}, ${followeeId}) ON CONFLICT DO NOTHING`;
  }

  async unfollow(followerId: number, followeeId: number): Promise<void> {
    await this.sql`DELETE FROM follows WHERE follower_id = ${followerId} AND followee_id = ${followeeId}`;
  }
}

/** The migrations of the users domain, applied at startup and by provision() in the tests. */
export const usersMigrations = {
  name: 'users-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-1-users',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000000-create-users',
          sql: `CREATE TABLE users (
            id SERIAL PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE UNIQUE INDEX users_email_lower ON users (lower(email));
          CREATE TABLE follows (
            follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            followee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (follower_id, followee_id)
          );`,
          down: 'DROP TABLE follows; DROP TABLE users;',
        },
      ],
    }),
  ],
};
