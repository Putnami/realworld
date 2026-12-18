import type { InferTable } from '@putnami/database';
import { ArrayOf, Column, DateIso, Int, Key, Optional, sqlSourceInline, Table } from '@putnami/database';

export const UsersTable = Table('users', {
  id: Key(Int, { autoGenerate: true }),
  username: Column(String),
  email: Column(String),
  passwordHash: Column(String),
  bio: Column(Optional(String)),
  image: Column(Optional(String)),
  createdAt: Column(DateIso, { default: 'now()' }),
});
export type UserRow = InferTable<typeof UsersTable>;

export const ArticlesTable = Table('articles', {
  id: Key(Int, { autoGenerate: true }),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  tagList: Column(ArrayOf(String)),
  authorId: Column(Int),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});
export type ArticleRow = InferTable<typeof ArticlesTable>;

export const CommentsTable = Table('comments', {
  id: Key(Int, { autoGenerate: true }),
  body: Column(String),
  articleId: Column(Int),
  authorId: Column(Int),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});
export type CommentRow = InferTable<typeof CommentsTable>;

/** Versioned migrations of the Conduit schema, applied at startup and by provision() in tests. */
export const conduitMigrations = {
  name: 'conduit-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit',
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
          );
          CREATE TABLE follows (
            follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            followee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (follower_id, followee_id)
          );`,
          down: 'DROP TABLE follows; DROP TABLE users;',
        },
        {
          name: '20261218000100-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            tag_list TEXT[] NOT NULL DEFAULT '{}',
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_created_at_idx ON articles (created_at DESC);
          CREATE INDEX articles_tag_list_idx ON articles USING GIN (tag_list);
          CREATE TABLE favorites (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX favorites_article_idx ON favorites (article_id);`,
          down: 'DROP TABLE favorites; DROP TABLE articles;',
        },
        {
          name: '20261218000200-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            body TEXT NOT NULL,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article_idx ON comments (article_id);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};
