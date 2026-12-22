import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The users table; its migration below creates it with the follows table. */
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

export const usersMigrations = {
  name: 'users-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'users',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000100-create-users',
          sql: `CREATE TABLE users (
            id UUID PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE TABLE follows (
            follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            followee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (follower_id, followee_id)
          );`,
          down: 'DROP TABLE follows; DROP TABLE users;',
        },
      ],
    }),
  ],
};
