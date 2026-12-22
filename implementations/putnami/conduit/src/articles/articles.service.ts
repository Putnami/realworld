import { forbidden, notFound } from '../domain/errors';
import type { Article, ArticlePage } from '../lib/types';
import type { ArticleFilter, ArticleRepository } from './articles.repository';

export interface ArticleInput {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export type ArticleChanges = Partial<ArticleInput>;

/** A URL-safe slug of a title, with a random suffix that keeps it unique. */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = crypto.randomUUID().slice(0, 8);
  return base ? `${base}-${suffix}` : suffix;
}

/** Articles: the feeds, one article, its writes by its author, its favorites and the tags. */
export class ArticleService {
  constructor(private readonly articles: ArticleRepository) {}

  list(filter: ArticleFilter, viewerId?: string): Promise<ArticlePage> {
    return this.articles.list(filter, viewerId);
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    const { id: _id, authorId: _authorId, ...article } = await this.load(slug, viewerId);
    return article;
  }

  private async load(slug: string, viewerId?: string) {
    const article = await this.articles.bySlug(slug, viewerId);
    if (!article) throw notFound('article');
    return article;
  }

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    const slug = slugify(input.title);
    const saved = await this.articles.save({
      id: crypto.randomUUID(),
      slug,
      title: input.title,
      description: input.description,
      body: input.body,
      authorId,
    });
    await this.articles.replaceTags(saved.id, input.tagList);
    return this.get(slug, authorId);
  }

  async update(userId: string, slug: string, changes: ArticleChanges): Promise<Article> {
    const article = await this.load(slug, userId);
    if (article.authorId !== userId) throw forbidden('article');
    const row = await this.articles.get({ id: article.id });
    if (!row) throw notFound('article');
    await this.articles.save({
      ...row,
      title: changes.title ?? row.title,
      description: changes.description ?? row.description,
      body: changes.body ?? row.body,
    });
    if (changes.tagList !== undefined) await this.articles.replaceTags(article.id, changes.tagList);
    await this.articles.touch(article.id);
    return this.get(slug, userId);
  }

  async remove(userId: string, slug: string): Promise<void> {
    const article = await this.load(slug, userId);
    if (article.authorId !== userId) throw forbidden('article');
    await this.articles.delete({ id: article.id });
  }

  async favorite(userId: string, slug: string, favorite: boolean): Promise<Article> {
    const article = await this.load(slug, userId);
    await this.articles.favorite(userId, article.id, favorite);
    return this.get(slug, userId);
  }

  /** The id of the article, or a 404. */
  async idOf(slug: string): Promise<string> {
    return (await this.load(slug)).id;
  }

  tags(): Promise<string[]> {
    return this.articles.tags();
  }
}
