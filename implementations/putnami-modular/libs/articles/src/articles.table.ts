import { ArrayOf, Column, DateIso, Key, Table, Uuid, sqlSourceInline } from '@putnami/database';
import type { InferTable } from '@putnami/database';

/** Articles reference their author by user id only: the users table belongs to identity. */
export const ArticlesTable = Table('articles', {
  id: Key(Uuid),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  tagList: Column(ArrayOf(String)),
  authorId: Column(Uuid),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

export type ArticleRow = InferTable<typeof ArticlesTable>;

export const FavoritesTable = Table('favorites', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000300-articles-create-articles',
          sql: `CREATE TABLE articles (
            id UUID PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            tag_list TEXT[] NOT NULL DEFAULT '{}',
            author_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_created_idx ON articles (created_at DESC);
          CREATE INDEX articles_tags_idx ON articles USING GIN (tag_list);`,
          down: 'DROP TABLE articles;',
        },
        {
          name: '20261222000301-articles-create-favorites',
          sql: `CREATE TABLE favorites (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX favorites_article_idx ON favorites (article_id);`,
          down: 'DROP TABLE favorites;',
        },
      ],
    }),
  ],
};
