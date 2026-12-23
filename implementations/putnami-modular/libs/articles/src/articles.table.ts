import type { InferTable } from '@putnami/database';
import { Column, DateIso, Int, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** Articles, owned by the articles module. `author_id` is an identity user id: no foreign key crosses the boundary. */
export const ArticlesTable = Table('articles', {
  id: Key(Uuid),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  authorId: Column(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});

/** The tags of an article, in the order its author gave them. */
export const ArticleTagsTable = Table('article_tags', {
  articleId: Key(Uuid),
  tag: Key(String),
  position: Column(Int),
});

/** Who favorited which article. */
export const FavoritesTable = Table('favorites', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export type ArticleRow = InferTable<typeof ArticlesTable>;

export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000300-create-articles',
          sql: `CREATE TABLE articles (
            id UUID PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_created_idx ON articles (created_at DESC, id);
          CREATE TABLE article_tags (
            article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag_idx ON article_tags (tag);
          CREATE TABLE favorites (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX favorites_article_idx ON favorites (article_id);`,
          down: 'DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
