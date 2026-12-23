import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The users table, owned by the identity module: no other module reads it. */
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
          name: '20260101000100-create-users',
          sql: `CREATE TABLE users (
            id UUID PRIMARY KEY,
            username TEXT NOT NULL,
            email TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE UNIQUE INDEX users_username_key ON users (username);
          CREATE UNIQUE INDEX users_email_key ON users (lower(email));`,
          down: 'DROP TABLE users;',
        },
      ],
    }),
  ],
};
