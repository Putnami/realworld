// The RealWorld JSON API under /api, as specs/api/openapi.yml describes it.
import type { BunRequest } from "bun";
import log from "@encore.dev/sdk/log";
import { signToken, verifyToken } from "./auth";
import * as conduit from "./domain";
import { AppError, type User } from "./domain";

type Req = BunRequest<string>;

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return json({ errors: err.errors }, err.status);
  log.error(err, "handling an API request");
  return json({ errors: { server: ["internal error"] } }, 500);
}

/** Wraps a handler so AppErrors become RealWorld error responses. */
function route(fn: (req: Req) => Promise<Response>) {
  return async (req: Req): Promise<Response> => {
    try {
      return await fn(req);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

function bearer(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^(?:Token|Bearer)\s+(\S+)$/i.exec(header.trim());
  return match ? match[1]! : "";
}

/** The authenticated user, or null when no token was sent. */
async function optionalUser(req: Request): Promise<User | null> {
  const token = bearer(req);
  if (token === null) return null;
  const id = token ? verifyToken(token) : null;
  const user = id ? await conduit.getUser(id) : null;
  if (!user) throw new AppError(401, { token: ["is invalid"] });
  return user;
}

async function requireUser(req: Request): Promise<User> {
  const user = await optionalUser(req);
  if (!user) throw new AppError(401, { token: ["is missing"] });
  return user;
}

/** Reads `{"<key>": {...}}` from the JSON body. */
async function body(req: Request, key: string): Promise<Record<string, unknown>> {
  const data: unknown = await req.json().catch(() => undefined);
  const inner = (data as Record<string, unknown> | null | undefined)?.[key];
  if (typeof inner !== "object" || inner === null || Array.isArray(inner)) {
    throw new AppError(422, { body: ["is invalid"] });
  }
  return inner as Record<string, unknown>;
}

const userJson = (u: User) => ({
  user: { username: u.username, email: u.email, bio: u.bio, image: u.image, token: signToken(u.id) },
});

/** List responses omit the article body. */
function listJson({ articles, articlesCount }: Awaited<ReturnType<typeof conduit.listArticles>>) {
  return { articles: articles.map(({ body: _body, ...rest }) => rest), articlesCount };
}

function intParam(url: URL, name: string): number | undefined {
  const v = url.searchParams.get(name);
  if (v === null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new AppError(422, { [name]: ["is invalid"] });
  return n;
}

function str(url: URL, name: string): string | undefined {
  return url.searchParams.get(name) ?? undefined;
}

export const apiRoutes = {
  "/api/users": {
    POST: route(async (req) => json(userJson(await conduit.registerUser(await body(req, "user"))), 201)),
  },
  "/api/users/login": {
    POST: route(async (req) => json(userJson(await conduit.loginUser(await body(req, "user"))))),
  },
  "/api/user": {
    GET: route(async (req) => json(userJson(await requireUser(req)))),
    PUT: route(async (req) => {
      const user = await requireUser(req);
      return json(userJson(await conduit.updateUser(user.id, await body(req, "user"))));
    }),
  },
  "/api/profiles/:username": {
    GET: route(async (req) => {
      const viewer = await optionalUser(req);
      return json({ profile: await conduit.getProfile(req.params.username!, viewer?.id ?? null) });
    }),
  },
  "/api/profiles/:username/follow": {
    POST: route(async (req) => {
      const viewer = await requireUser(req);
      return json({ profile: await conduit.setFollowing(viewer.id, req.params.username!, true) });
    }),
    DELETE: route(async (req) => {
      const viewer = await requireUser(req);
      return json({ profile: await conduit.setFollowing(viewer.id, req.params.username!, false) });
    }),
  },
  "/api/articles": {
    GET: route(async (req) => {
      const viewer = await optionalUser(req);
      const url = new URL(req.url);
      const filter = {
        tag: str(url, "tag"),
        author: str(url, "author"),
        favorited: str(url, "favorited"),
        limit: intParam(url, "limit"),
        offset: intParam(url, "offset"),
      };
      return json(listJson(await conduit.listArticles(filter, viewer?.id ?? null)));
    }),
    POST: route(async (req) => {
      const viewer = await requireUser(req);
      return json({ article: await conduit.createArticle(viewer.id, await body(req, "article")) }, 201);
    }),
  },
  "/api/articles/feed": {
    GET: route(async (req) => {
      const viewer = await requireUser(req);
      const url = new URL(req.url);
      const filter = { feedOf: viewer.id, limit: intParam(url, "limit"), offset: intParam(url, "offset") };
      return json(listJson(await conduit.listArticles(filter, viewer.id)));
    }),
  },
  "/api/articles/:slug": {
    GET: route(async (req) => {
      const viewer = await optionalUser(req);
      return json({ article: await conduit.getArticle(req.params.slug!, viewer?.id ?? null) });
    }),
    PUT: route(async (req) => {
      const viewer = await requireUser(req);
      const input = await body(req, "article");
      return json({ article: await conduit.updateArticle(viewer.id, req.params.slug!, input) });
    }),
    DELETE: route(async (req) => {
      const viewer = await requireUser(req);
      await conduit.deleteArticle(viewer.id, req.params.slug!);
      return new Response(null, { status: 204 });
    }),
  },
  "/api/articles/:slug/favorite": {
    POST: route(async (req) => {
      const viewer = await requireUser(req);
      return json({ article: await conduit.setFavorite(viewer.id, req.params.slug!, true) });
    }),
    DELETE: route(async (req) => {
      const viewer = await requireUser(req);
      return json({ article: await conduit.setFavorite(viewer.id, req.params.slug!, false) });
    }),
  },
  "/api/articles/:slug/comments": {
    GET: route(async (req) => {
      const viewer = await optionalUser(req);
      return json({ comments: await conduit.listComments(req.params.slug!, viewer?.id ?? null) });
    }),
    POST: route(async (req) => {
      const viewer = await requireUser(req);
      const input = await body(req, "comment");
      return json({ comment: await conduit.addComment(viewer.id, req.params.slug!, input) }, 201);
    }),
  },
  "/api/articles/:slug/comments/:id": {
    DELETE: route(async (req) => {
      const viewer = await requireUser(req);
      await conduit.deleteComment(viewer.id, req.params.slug!, Number(req.params.id));
      return new Response(null, { status: 204 });
    }),
  },
  "/api/tags": {
    GET: route(async () => json({ tags: await conduit.listTags() })),
  },
};
