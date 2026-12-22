import { Column, DateIso, Key, Optional, Table, Uuid, sqlSourceInline } from '@putnami/database';
import type { InferTable } from '@putnami/database';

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

/** The identity domain owns the users table; its migrations come first in name order. */
export const identityMigrations = {
  name: 'identity-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'identity',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000100-identity-create-users',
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
