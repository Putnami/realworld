import { Repository } from '@putnami/database';
import { type UserRow, UsersTable } from './users.table';

/** Module-private: other domains reach users through IdentityService only. */
export class UsersRepository extends Repository<typeof UsersTable> {
  constructor() {
    super(UsersTable);
  }

  async insert(user: { username: string; email: string; passwordHash: string }): Promise<UserRow> {
    const [row] = await this.sql<UserRow[]>`
      INSERT INTO users (username, email, password_hash)
      VALUES (${user.username}, ${user.email}, ${user.passwordHash})
      RETURNING *`;
    return normalize(row as UserRow);
  }

  async byId(id: number): Promise<UserRow | undefined> {
    const conn = await this.conn('read');
    const [row] = await conn<UserRow[]>`SELECT * FROM users WHERE id = ${id}`;
    return row ? normalize(row) : undefined;
  }

  async byEmail(email: string): Promise<UserRow | undefined> {
    const conn = await this.conn('read');
    const [row] = await conn<UserRow[]>`SELECT * FROM users WHERE lower(email) = lower(${email})`;
    return row ? normalize(row) : undefined;
  }

  async byUsername(username: string): Promise<UserRow | undefined> {
    const conn = await this.conn('read');
    const [row] = await conn<UserRow[]>`SELECT * FROM users WHERE username = ${username}`;
    return row ? normalize(row) : undefined;
  }

  async byIds(ids: number[]): Promise<UserRow[]> {
    if (ids.length === 0) return [];
    const conn = await this.conn('read');
    const rows = await conn<UserRow[]>`SELECT * FROM users WHERE id IN ${conn(ids)}`;
    return rows.map(normalize);
  }

  async patch(
    id: number,
    fields: Partial<Pick<UserRow, 'username' | 'email' | 'passwordHash' | 'bio' | 'image'>>,
  ): Promise<UserRow> {
    const keys = Object.keys(fields) as (keyof typeof fields)[];
    if (keys.length > 0) {
      await this.sql`UPDATE users SET ${this.sql(fields, ...keys)} WHERE id = ${id}`;
    }
    const row = await this.byId(id);
    if (!row) throw new Error(`user ${id} vanished`);
    return row;
  }
}

function normalize(row: UserRow): UserRow {
  return { ...row, bio: row.bio ?? undefined, image: row.image ?? undefined };
}
