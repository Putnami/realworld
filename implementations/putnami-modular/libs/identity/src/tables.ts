import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, Optional, Repository, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The users table, owned by the identity domain: no other domain reads it. */
export const UsersTable = Table('users', {
  id: Key(Uuid),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export type UserRow = InferTable<typeof UsersTable>;

/** The migrations of the identity domain, applied by the SQL plugin of the application. */
export const identityMigrations = {
  name: 'identity-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'identity',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261217000000-create-users',
          sql: `CREATE TABLE users (
            id UUID PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );`,
          down: 'DROP TABLE users;',
        },
      ],
    }),
  ],
};

/** The repository of the users table, private to the identity module. */
export class UserRepository extends Repository<typeof UsersTable> {
  constructor() {
    super(UsersTable);
  }

  findByEmail(email: string) {
    return this.findOne({ email });
  }

  findByUsername(username: string) {
    return this.findOne({ username });
  }

  async findByIds(ids: string[]): Promise<UserRow[]> {
    if (ids.length === 0) return [];
    return this.find({ id: { in: ids } } as never);
  }
}
