import { Column, DateIso, Int, Key, Optional, Table, sqlSourceInline } from '@putnami/database';
import type { InferTable } from '@putnami/database';

export const UsersTable = Table('users', {
  id: Key(Int),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
  createdAt: Column(DateIso),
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
          name: '20261218000000-create-users',
          sql: `CREATE TABLE users (
            id SERIAL PRIMARY KEY,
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
