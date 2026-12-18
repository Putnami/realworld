import { ForbiddenException, HttpResponse, NotFoundException, type Principal, redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import type { Article, ErrorMap } from '../lib/types';
import { clearSessionCookie, sessionCookie } from './auth';
import { type ConduitService, DomainError } from './conduit';
import { viewerIdOf } from './http';

export const PAGE_SIZE = 10;

export interface FeedData {
  articles: Article[];
  articlesCount: number;
  page: number;
  pageCount: number;
}

export const pageNumber = (raw: number | undefined): number => (raw && raw > 0 ? Math.floor(raw) : 1);

/** One page of a feed, PAGE_SIZE articles per page. */
export async function loadFeed(
  conduit: ConduitService,
  user: Principal | undefined,
  filters: { tag?: string; author?: string; favorited?: string; following?: boolean },
  page: number,
): Promise<FeedData> {
  const viewerId = viewerIdOf(user);
  const { articles, articlesCount } = await conduit.listArticles(
    {
      tag: filters.tag,
      author: filters.author,
      favorited: filters.favorited,
      feedOf: filters.following ? (viewerId ?? -1) : undefined,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    },
    viewerId,
  );
  return { articles, articlesCount, page, pageCount: Math.ceil(articlesCount / PAGE_SIZE) };
}

/** Sends a signed-out visitor to the login page. */
export function requireViewer(user: Principal | undefined): number {
  const id = viewerIdOf(user);
  if (id === null) throw redirect('/login', 303);
  return id;
}

/** An action's failure: the page shows `errors` in `.error-messages`, with the values the user typed. */
export function refuse(errors: ErrorMap, values: Record<string, unknown> = {}) {
  return invalid({ errors, values });
}

/** Runs a domain call; a DomainError becomes the form's error list instead of an exception. */
export async function attempt<T>(
  run: () => Promise<T>,
  values: Record<string, unknown> = {},
): Promise<{ ok: true; value: T } | { ok: false; failure: ReturnType<typeof refuse> }> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, failure: refuse(error.errors, values) };
    throw error;
  }
}

/** Signs the browser in: the token goes in the httpOnly session cookie, never in the page. */
export const signedIn = (token: string, to = '/') =>
  HttpResponse.redirect(to, 303).pushHeader('Set-Cookie', sessionCookie(token));

export const signedOut = (to = '/') => HttpResponse.redirect(to, 303).pushHeader('Set-Cookie', clearSessionCookie());

export const back = (to: string) => redirect(to, 303);

/** The favorite button of a feed's article previews, shared by every page that lists articles. */
export async function toggleFavorite(
  conduit: ConduitService,
  user: Principal | undefined,
  slug: string | undefined,
  favorite: boolean,
): Promise<void> {
  const userId = requireViewer(user);
  if (slug) await conduit.favorite(userId, slug, favorite);
}

/** A missing article or profile renders the not-found page, not the API's JSON error. */
export async function orNotFound<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof DomainError && error.status === 404) throw new NotFoundException(error.message);
    if (error instanceof DomainError && error.status === 403) throw new ForbiddenException(error.message);
    throw error;
  }
}
