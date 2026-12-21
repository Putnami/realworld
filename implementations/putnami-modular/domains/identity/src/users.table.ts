import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The users table: owned by the identity domain, never read by another one. */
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

export const identityMigrations = {
  name: 'identity-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'identity',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000100-create-users',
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
