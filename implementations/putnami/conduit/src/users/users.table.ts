import type { InferTable } from '@putnami/database';
import { Column, Key, Optional, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The users table: the accounts of Conduit, read and written by UserService. */
export const UsersTable = Table('users', {
  id: Key(Uuid),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
});

export type UserRow = InferTable<typeof UsersTable>;

/** The users and follows tables, created before the articles that reference them. */
export const usersMigrations = {
  name: 'users-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-1-users',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000001-create-users',
          sql: `CREATE TABLE users (
            id UUID PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT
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
