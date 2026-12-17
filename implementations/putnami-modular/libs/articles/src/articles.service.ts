import { type ErrorMap, forbidden, invalid, notFound } from 'kernel';
import type { Profile, ProfileService } from 'profiles';
import type { ArticleEvents } from './events';
import type { ArticleQuery, ArticleRecord, ArticleRepository } from './tables';

/** An article as the API and the pages show it. */
export interface Article {
  slug: string;
  title: string;
  description: string;
  body: string;
  tagList: string[];
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
}

export interface ArticlePage {
  articles: Article[];
  articlesCount: number;
}

export interface ArticleInput {
  title?: unknown;
  description?: unknown;
  body?: unknown;
  tagList?: unknown;
}

export interface ArticleFilters {
  tag?: string;
  author?: string;
  favorited?: string;
  limit: number;
  offset: number;
}

const blank = (value: unknown) => typeof value !== 'string' || value.trim() === '';

function slugify(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'article';
}

/** Tags as RealWorld keeps them: trimmed, without blanks or duplicates, in their given order. */
function tagsOf(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const tags: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return undefined;
    const tag = item.trim();
    if (tag !== '' && !tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

/** Articles, tags, favorites and the feed: the public service of the articles domain. */
export class ArticleService {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly profiles: ProfileService,
    private readonly events: ArticleEvents,
  ) {}

  async create(authorId: string, input: ArticleInput): Promise<Article> {
    const errors: ErrorMap = {};
    for (const field of ['title', 'description', 'body'] as const) {
      if (blank(input[field])) errors[field] = ["can't be blank"];
    }
    const tags = input.tagList === undefined ? [] : tagsOf(input.tagList);
    if (!tags) errors['tagList'] = ['must be a list of tags'];
    if (Object.keys(errors).length > 0 || !tags) throw invalid(errors);

    const title = String(input.title).trim();
    const id = crypto.randomUUID();
    await this.articles.save({
      id,
      slug: await this.uniqueSlug(title),
      title,
      description: String(input.description).trim(),
      body: String(input.body),
      authorId,
    });
    await this.articles.setTags(id, tags);
    return this.bySlugOf(id, authorId);
  }

  async get(slug: string, viewerId?: string): Promise<Article> {
    const record = await this.articles.bySlug(slug, viewerId);
    if (!record) throw notFound('article');
    return this.decorate(record, viewerId);
  }

  async update(viewerId: string, slug: string, input: ArticleInput): Promise<Article> {
    const record = await this.owned(viewerId, slug);
    const errors: ErrorMap = {};
    for (const field of ['title', 'description', 'body'] as const) {
      if (field in input && blank(input[field])) errors[field] = ["can't be blank"];
    }
    const tags = 'tagList' in input ? tagsOf(input.tagList) : undefined;
    if ('tagList' in input && !tags) errors['tagList'] = ['must be a list of tags'];
    if (Object.keys(errors).length > 0) throw invalid(errors);

    const title = 'title' in input ? String(input.title).trim() : record.title;
    await this.articles.touch(record.id, {
      slug: title !== record.title ? await this.uniqueSlug(title) : record.slug,
      title,
      description: 'description' in input ? String(input.description).trim() : record.description,
      body: 'body' in input ? String(input.body) : record.body,
    });
    if (tags) await this.articles.setTags(record.id, tags);
    return this.bySlugOf(record.id, viewerId);
  }

  async delete(viewerId: string, slug: string): Promise<void> {
    const record = await this.owned(viewerId, slug);
    await this.events.emitDeleted(record.id);
    await this.articles.remove(record.id);
  }

  async favorite(viewerId: string, slug: string): Promise<Article> {
    const record = await this.articles.bySlug(slug);
    if (!record) throw notFound('article');
    await this.articles.favorite(viewerId, record.id);
    return this.get(slug, viewerId);
  }

  async unfavorite(viewerId: string, slug: string): Promise<Article> {
    const record = await this.articles.bySlug(slug);
    if (!record) throw notFound('article');
    await this.articles.unfavorite(viewerId, record.id);
    return this.get(slug, viewerId);
  }

  /** The global list, filtered by tag, author or favoriting user, newest first. */
  async list(filters: ArticleFilters, viewerId?: string): Promise<ArticlePage> {
    const query: ArticleQuery = { tag: filters.tag || undefined, limit: filters.limit, offset: filters.offset };
    if (filters.author) {
      query.authorId = await this.profiles.userIdOf(filters.author);
      if (!query.authorId) return { articles: [], articlesCount: 0 };
    }
    if (filters.favorited) {
      query.favoritedBy = await this.profiles.userIdOf(filters.favorited);
      if (!query.favoritedBy) return { articles: [], articlesCount: 0 };
    }
    return this.page(query, viewerId);
  }

  /** The articles of the authors `viewerId` follows, newest first. */
  async feed(viewerId: string, page: { limit: number; offset: number }): Promise<ArticlePage> {
    const authorIds = await this.profiles.followeesOf(viewerId);
    return this.page({ authorIds, ...page }, viewerId);
  }

  /**
   * The articles of `ids`, in that order, as lists show them: for the domains
   * that keep their own lists of articles. An id with no article is left out.
   */
  async byIds(ids: string[], viewerId?: string): Promise<Article[]> {
    const records = await this.articles.byIds(ids, viewerId);
    const authors = await this.profiles.profilesOf(
      records.map((r) => r.authorId),
      viewerId,
    );
    const byId = new Map(records.map((record) => [record.id, record]));
    return ids.flatMap((id) => {
      const record = byId.get(id);
      return record ? [this.toArticle(record, authors.get(record.authorId))] : [];
    });
  }

  tags(): Promise<string[]> {
    return this.articles.allTags();
  }

  /** The id of the article behind a slug, for the domains that keep data about articles; 404 `article` otherwise. */
  async idOf(slug: string): Promise<string> {
    const record = await this.articles.findOne({ slug });
    if (!record) throw notFound('article');
    return record.id;
  }

  private async page(query: ArticleQuery, viewerId?: string): Promise<ArticlePage> {
    const { records, total } = await this.articles.search(query, viewerId);
    const authors = await this.profiles.profilesOf(
      records.map((r) => r.authorId),
      viewerId,
    );
    return {
      articles: records.map((record) => this.toArticle(record, authors.get(record.authorId))),
      articlesCount: total,
    };
  }

  private async owned(viewerId: string, slug: string): Promise<ArticleRecord> {
    const record = await this.articles.bySlug(slug);
    if (!record) throw notFound('article');
    if (record.authorId !== viewerId) throw forbidden('article');
    return record;
  }

  private async bySlugOf(id: string, viewerId?: string): Promise<Article> {
    const row = await this.articles.get({ id });
    if (!row) throw notFound('article');
    return this.get(row.slug, viewerId);
  }

  private async decorate(record: ArticleRecord, viewerId?: string): Promise<Article> {
    const authors = await this.profiles.profilesOf([record.authorId], viewerId);
    return this.toArticle(record, authors.get(record.authorId));
  }

  private toArticle(record: ArticleRecord, author: Profile | undefined): Article {
    return {
      slug: record.slug,
      title: record.title,
      description: record.description,
      body: record.body,
      tagList: record.tagList,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      favorited: record.favorited,
      favoritesCount: record.favoritesCount,
      author: author ?? { username: '', bio: null, image: null, following: false },
    };
  }

  private async uniqueSlug(title: string): Promise<string> {
    const base = slugify(title);
    if (!(await this.articles.slugExists(base))) return base;
    for (;;) {
      const candidate = `${base}-${Math.random().toString(36).slice(2, 8)}`;
      if (!(await this.articles.slugExists(candidate))) return candidate;
    }
  }
}
