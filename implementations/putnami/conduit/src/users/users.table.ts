import { Column, Int, Key, Optional, sqlSourceInline, Table } from '@putnami/database';
import type { InferTable } from '@putnami/database';

export const UsersTable = Table('users', {
  id: Key(Int),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
});

export type UserRow = InferTable<typeof UsersTable>;

export const FollowsTable = Table('follows', {
  followerId: Key(Int),
  followeeId: Key(Int),
});

export const usersMigrations = {
  name: 'users-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'users',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261223000100-create-users',
          sql: `CREATE TABLE users (
            id SERIAL PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT
          );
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
