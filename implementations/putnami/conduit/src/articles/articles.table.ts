import { ArrayOf, Column, DateIso, Int, Key, sqlSourceInline, Table } from '@putnami/database';
import type { InferTable } from '@putnami/database';

export const ArticlesTable = Table('articles', {
  id: Key(Int),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  tagList: Column(ArrayOf(String)),
  authorId: Column(Int),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

export type ArticleRow = InferTable<typeof ArticlesTable>;

export const FavoritesTable = Table('favorites', {
  userId: Key(Int),
  articleId: Key(Int),
});

export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261223000200-create-articles',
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
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_tags_idx ON articles USING GIN (tag_list);
          CREATE TABLE favorites (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, article_id)
          );`,
          down: 'DROP TABLE favorites; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
