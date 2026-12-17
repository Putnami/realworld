import type { HttpRequestContext } from '@putnami/application';
import { useContext } from '@putnami/runtime';
import type { IdentityService } from 'identity';
import { tokenMissing, unauthorized } from 'kernel';

/** The cookie the frontend keeps its session token in. */
export const SESSION_COOKIE = 'jwt';

/** Who sends a request: the user its token names, if any. */
export interface Viewer {
  userId: string | undefined;
  token: string | undefined;
  invalidToken: boolean;
}

function cookie(header: string | null, name: string): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

function tokenOf(headers: Headers): string | undefined {
  const authorization = headers.get('authorization');
  if (authorization) {
    const [scheme, token] = authorization.trim().split(/\s+/, 2);
    if (token && (scheme === 'Token' || scheme === 'Bearer')) return token;
    return authorization.trim();
  }
  return cookie(headers.get('cookie'), SESSION_COOKIE) || undefined;
}

/**
 * The viewer of the current request: the user its `Authorization: Token <jwt>`
 * header names, or, for the pages, its session cookie. API routes and page
 * loaders and actions inject this one singleton; it reads the request from the
 * async context and checks the token's signature, with no database read.
 */
export class Session {
  constructor(private readonly identity: IdentityService) {}

  viewer(): Viewer {
    const token = tokenOf(useContext<HttpRequestContext>().req.headers);
    if (!token) return { userId: undefined, token: undefined, invalidToken: false };
    const userId = this.identity.userIdOf(token);
    return { userId, token: userId ? token : undefined, invalidToken: !userId };
  }

  /** The signed-in user's id, or `undefined`: a request with an invalid token reads as anonymous. */
  userId(): string | undefined {
    return this.viewer().userId;
  }

  /** The signed-in user's id; a 401 when the request has no valid token. */
  requireUser(): string {
    const viewer = this.viewer();
    if (viewer.userId) return viewer.userId;
    throw viewer.invalidToken ? unauthorized({ token: ['is invalid'] }) : tokenMissing();
  }
}
