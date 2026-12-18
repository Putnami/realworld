// The server-rendered Conduit frontend. Pages call the domain directly; forms
// post back to the server, which redirects (POST/redirect/GET). The session is
// the same JWT the API issues, kept in an httpOnly cookie.
import type { BunRequest } from "bun";
import log from "@encore.dev/sdk/log";
import { signToken, verifyToken } from "./auth";
import * as conduit from "./domain";
import { AppError, type Article, type Comment, type Profile, type User } from "./domain";
import { Html, html, raw, renderMarkdown } from "./html";

type Req = BunRequest<string>;

const PAGE_SIZE = 10;
const COOKIE = "conduit_session";
const DEFAULT_AVATAR = "/default-avatar.svg";

// ---- Session and responses -----------------------------------------------

function cookies(req: Request): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0) out.set(part.slice(0, at).trim(), decodeURIComponent(part.slice(at + 1).trim()));
  }
  return out;
}

async function sessionUser(req: Request): Promise<User | null> {
  const token = cookies(req).get(COOKIE);
  const id = token ? verifyToken(token) : null;
  return id ? conduit.getUser(id) : null;
}

function sessionCookie(user: User | null): string {
  return user
    ? `${COOKIE}=${signToken(user.id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`
    : `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function redirect(location: string, setCookie?: string): Response {
  const headers = new Headers({ Location: location });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers });
}

/** Only same-site paths are accepted as redirect targets. */
function safePath(value: string | null | undefined, fallback: string): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}

function page(body: Html, status = 200): Response {
  return new Response(`<!DOCTYPE html>\n${body}`, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

type Handler = (req: Req, viewer: User | null) => Promise<Response>;

/** Resolves the session and turns errors into an error page. */
function pageRoute(fn: Handler) {
  return async (req: Req): Promise<Response> => {
    let viewer: User | null = null;
    try {
      viewer = await sessionUser(req);
      return await fn(req, viewer);
    } catch (err) {
      if (!(err instanceof AppError)) log.error(err, "rendering a page");
      const status = err instanceof AppError ? err.status : 500;
      const message = status === 404 ? "This page does not exist." : "Something went wrong.";
      return page(layout("Conduit", viewer, "", errorPage(message)), status);
    }
  };
}

async function form(req: Request): Promise<FormData> {
  try {
    return (await req.formData()) as unknown as FormData;
  } catch {
    return new FormData();
  }
}

const field = (data: FormData, name: string) => {
  const v = data.get(name);
  return typeof v === "string" ? v : "";
};

// ---- Building blocks -------------------------------------------------------

const avatar = (image: string | null) => image || DEFAULT_AVATAR;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function errorList(errors: Record<string, string[]> | null): Html {
  if (!errors) return html``;
  const items = Object.entries(errors).flatMap(([key, messages]) =>
    messages.map((m) => html`<li>${key === "credentials" ? "email or password" : key} ${m}</li>`),
  );
  return html`<ul class="error-messages">${items}</ul>`;
}

function debugScript(viewer: User | null): Html {
  const user = viewer ? { username: viewer.username, email: viewer.email, bio: viewer.bio, image: viewer.image, token: "" } : null;
  const data = JSON.stringify(user).replaceAll("<", "\\u003c");
  return raw(`<script>(function(){var u=${data};window.__conduit_debug__={getToken:function(){return null},` +
    `getAuthState:function(){return u?"authenticated":"unauthenticated"},getCurrentUser:function(){return u}};})();</script>`);
}

function navItem(href: string, label: Html | string, active: boolean): Html {
  return html`<li class="nav-item"><a class="nav-link${active ? " active" : ""}" href="${href}">${label}</a></li>`;
}

function layout(title: string, viewer: User | null, active: string, content: Html): Html {
  const items = viewer
    ? [
        navItem("/", "Home", active === "home"),
        navItem("/editor", html`<i class="ion-compose"></i>&nbsp;New Article`, active === "editor"),
        navItem("/settings", html`<i class="ion-gear-a"></i>&nbsp;Settings`, active === "settings"),
        navItem(
          `/profile/${encodeURIComponent(viewer.username)}`,
          html`<img src="${avatar(viewer.image)}" class="user-pic" />${viewer.username}`,
          active === "me",
        ),
      ]
    : [
        navItem("/", "Home", active === "home"),
        navItem("/login", "Sign in", active === "login"),
        navItem("/register", "Sign up", active === "register"),
      ];
  return html`<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/ionicons/2.0.1/css/ionicons.min.css" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css?family=Source+Sans+Pro:300,400,600,700|Lora:400,700" />
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <nav class="navbar navbar-light">
    <div class="container">
      <a class="navbar-brand" href="/">conduit</a>
      <ul class="nav navbar-nav pull-xs-right">${items}</ul>
    </div>
  </nav>
  ${content}
  <footer>
    <div class="container">
      <a href="/" class="logo-font">conduit</a>
      <span class="attribution">An interactive learning project. Code &amp; design licensed under MIT.</span>
    </div>
  </footer>
  ${debugScript(viewer)}
</body>
</html>`;
}

function errorPage(message: string): Html {
  return html`<div class="container page"><div class="row"><div class="col-xs-12"><p>${message}</p></div></div></div>`;
}

const profileHref = (username: string) => `/profile/${encodeURIComponent(username)}`;
const articleHref = (slug: string) => `/article/${encodeURIComponent(slug)}`;
const tagHref = (tag: string) => `/tag/${encodeURIComponent(tag)}`;

function hidden(name: string, value: string): Html {
  return html`<input type="hidden" name="${name}" value="${value}" />`;
}

function favoriteButton(article: Article, back: string, compact: boolean): Html {
  const on = article.favorited;
  const cls = on ? "btn-primary" : "btn-outline-primary";
  const label = compact
    ? html`<i class="ion-heart"></i> ${article.favoritesCount}`
    : html`<i class="ion-heart"></i>&nbsp; ${on ? "Unfavorite" : "Favorite"} Article <span class="counter">(${article.favoritesCount})</span>`;
  return html`<form method="post" action="${articleHref(article.slug)}/favorite"${compact ? raw(' class="pull-xs-right"') : ""} style="display:inline">
    ${hidden("action", on ? "unfavorite" : "favorite")}${hidden("redirect", back)}
    <button type="submit" class="btn btn-sm ${cls}">${label}</button>
  </form>`;
}

function followButton(profile: Profile, back: string, extraClass = ""): Html {
  const on = profile.following;
  return html`<form method="post" action="${profileHref(profile.username)}/follow" style="display:inline">
    ${hidden("action", on ? "unfollow" : "follow")}${hidden("redirect", back)}
    <button type="submit" class="btn btn-sm ${on ? "btn-secondary" : "btn-outline-secondary"}${extraClass}">
      <i class="ion-plus-round"></i>&nbsp; ${on ? "Unfollow" : "Follow"} ${profile.username}
    </button>
  </form>`;
}

function preview(article: Article, back: string): Html {
  const author = article.author;
  return html`<div class="article-preview">
    <div class="article-meta">
      <a href="${profileHref(author.username)}"><img src="${avatar(author.image)}" /></a>
      <div class="info">
        <a href="${profileHref(author.username)}" class="author">${author.username}</a>
        <span class="date">${formatDate(article.createdAt)}</span>
      </div>
      ${favoriteButton(article, back, true)}
    </div>
    <a href="${articleHref(article.slug)}" class="preview-link">
      <h1>${article.title}</h1>
      <p>${article.description}</p>
      <span>Read more...</span>
      <ul class="tag-list">${article.tagList.map((t) => html`<li class="tag-default tag-pill tag-outline">${t}</li>`)}</ul>
    </a>
  </div>`;
}

function pagination(count: number, current: number, href: (page: number) => string): Html {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return html``;
  const items = Array.from({ length: pages }, (_, i) => i + 1).map(
    (n) =>
      html`<li class="page-item${n === current ? " active" : ""}"><a class="page-link" href="${href(n)}">${n}</a></li>`,
  );
  return html`<nav><ul class="pagination">${items}</ul></nav>`;
}

function pageNumber(url: URL): number {
  const n = Number(url.searchParams.get("page") ?? "1");
  return Number.isInteger(n) && n > 0 ? n : 1;
}

function articleList(
  result: { articles: Article[]; articlesCount: number },
  current: number,
  href: (page: number) => string,
  back: string,
  empty: Html,
): Html {
  if (result.articles.length === 0) return empty;
  return html`${result.articles.map((a) => preview(a, back))}${pagination(result.articlesCount, current, href)}`;
}

const withPage = (base: string, n: number, sep = "?") => (n === 1 ? base : `${base}${sep}page=${n}`);

// ---- Home ------------------------------------------------------------------

async function home(req: Req, viewer: User | null, tag?: string): Promise<Response> {
  const url = new URL(req.url);
  const following = !tag && url.searchParams.get("feed") === "following";
  if (following && !viewer) return redirect("/login");
  const current = pageNumber(url);
  const filter = {
    tag,
    feedOf: following ? viewer!.id : undefined,
    limit: PAGE_SIZE,
    offset: (current - 1) * PAGE_SIZE,
  };
  const [result, tags] = await Promise.all([conduit.listArticles(filter, viewer?.id ?? null), conduit.listTags(20)]);
  const base = tag ? tagHref(tag) : following ? "/?feed=following" : "/";
  const href = (n: number) => withPage(base, n, following ? "&" : "?");
  const back = url.pathname + url.search;
  const empty = following
    ? html`<div class="empty-feed-message">Your feed is empty. Follow some authors, or browse the <a href="/">Global Feed</a>.</div>`
    : html`<div class="empty-feed-message">No articles are here... yet.</div>`;
  const tabs = [
    viewer ? navItem("/?feed=following", "Your Feed", following) : html``,
    navItem("/", "Global Feed", !following && !tag),
    tag ? navItem(tagHref(tag), html`<i class="ion-pound"></i> ${tag}`, true) : html``,
  ];
  const content = html`<div class="home-page">
    <div class="banner"><div class="container">
      <h1 class="logo-font">conduit</h1>
      <p>A place to share your knowledge.</p>
    </div></div>
    <div class="container page"><div class="row">
      <div class="col-md-9">
        <div class="feed-toggle"><ul class="nav nav-pills outline-active">${tabs}</ul></div>
        ${articleList(result, current, href, back, empty)}
      </div>
      <div class="col-md-3"><div class="sidebar">
        <p>Popular Tags</p>
        <div class="tag-list">${tags.map((t) => html`<a href="${tagHref(t)}" class="tag-pill tag-default">${t}</a>`)}</div>
      </div></div>
    </div></div>
  </div>`;
  return page(layout("Home — Conduit", viewer, "home", content));
}

// ---- Login, register, logout ---------------------------------------------

function authPage(kind: "login" | "register", values: Record<string, string>, errors: Record<string, string[]> | null) {
  const login = kind === "login";
  const input = (name: string, type: string, placeholder: string) =>
    html`<fieldset class="form-group"><input class="form-control form-control-lg" type="${type}" name="${name}" placeholder="${placeholder}" value="${values[name] ?? ""}" /></fieldset>`;
  return html`<div class="auth-page"><div class="container page"><div class="row">
    <div class="col-md-6 offset-md-3 col-xs-12">
      <h1 class="text-xs-center">${login ? "Sign in" : "Sign up"}</h1>
      <p class="text-xs-center">${login ? html`<a href="/register">Need an account?</a>` : html`<a href="/login">Have an account?</a>`}</p>
      ${errorList(errors)}
      <form method="post" action="/${kind}">
        ${login ? html`` : input("username", "text", "Username")}
        ${input("email", "text", "Email")}
        <fieldset class="form-group"><input class="form-control form-control-lg" type="password" name="password" placeholder="Password" /></fieldset>
        <button type="submit" class="btn btn-lg btn-primary pull-xs-right">${login ? "Sign in" : "Sign up"}</button>
      </form>
    </div>
  </div></div></div>`;
}

function authRoutes(kind: "login" | "register") {
  const title = kind === "login" ? "Sign in — Conduit" : "Sign up — Conduit";
  return {
    GET: pageRoute(async (_req, viewer) =>
      viewer ? redirect("/") : page(layout(title, null, kind, authPage(kind, {}, null))),
    ),
    POST: pageRoute(async (req) => {
      const data = await form(req);
      const values = { username: field(data, "username"), email: field(data, "email"), password: field(data, "password") };
      try {
        const user = kind === "login" ? await conduit.loginUser(values) : await conduit.registerUser(values);
        return redirect("/", sessionCookie(user));
      } catch (err) {
        if (!(err instanceof AppError) || err.status >= 500) throw err;
        return page(layout(title, null, kind, authPage(kind, values, err.errors)), err.status);
      }
    }),
  };
}

// ---- Settings --------------------------------------------------------------

function settingsPage(values: Record<string, string>, errors: Record<string, string[]> | null): Html {
  return html`<div class="settings-page"><div class="container page"><div class="row">
    <div class="col-md-6 offset-md-3 col-xs-12">
      <h1 class="text-xs-center">Your Settings</h1>
      ${errorList(errors)}
      <form method="post" action="/settings"><fieldset>
        <fieldset class="form-group"><input class="form-control" type="text" name="image" placeholder="URL of profile picture" value="${values.image}" /></fieldset>
        <fieldset class="form-group"><input class="form-control form-control-lg" type="text" name="username" placeholder="Your Name" value="${values.username}" /></fieldset>
        <fieldset class="form-group"><textarea class="form-control form-control-lg" rows="8" name="bio" placeholder="Short bio about you">${values.bio}</textarea></fieldset>
        <fieldset class="form-group"><input class="form-control form-control-lg" type="text" name="email" placeholder="Email" value="${values.email}" /></fieldset>
        <fieldset class="form-group"><input class="form-control form-control-lg" type="password" name="password" placeholder="New Password" /></fieldset>
        <button type="submit" class="btn btn-lg btn-primary pull-xs-right">Update Settings</button>
      </fieldset></form>
      <hr />
      <form method="post" action="/logout"><button type="submit" class="btn btn-outline-danger">Or click here to logout.</button></form>
    </div>
  </div></div></div>`;
}

const settingsRoutes = {
  GET: pageRoute(async (_req, viewer) => {
    if (!viewer) return redirect("/login");
    const values = { image: viewer.image ?? "", username: viewer.username, bio: viewer.bio ?? "", email: viewer.email };
    return page(layout("Settings — Conduit", viewer, "settings", settingsPage(values, null)));
  }),
  POST: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const data = await form(req);
    const values = {
      image: field(data, "image"),
      username: field(data, "username"),
      bio: field(data, "bio"),
      email: field(data, "email"),
    };
    const password = field(data, "password");
    try {
      const user = await conduit.updateUser(viewer.id, password ? { ...values, password } : values);
      return redirect(profileHref(user.username), sessionCookie(user));
    } catch (err) {
      if (!(err instanceof AppError) || err.status >= 500) throw err;
      return page(layout("Settings — Conduit", viewer, "settings", settingsPage(values, err.errors)), err.status);
    }
  }),
};

// ---- Editor ----------------------------------------------------------------

const TAG_SCRIPT = raw(`<script>(function(){
var input=document.querySelector('input[placeholder="Enter tags"]');var list=document.getElementById('editor-tags');
function add(t){t=t.trim();if(!t)return;
var dup=[].some.call(list.querySelectorAll('input[name=tag]'),function(i){return i.value===t});if(dup)return;
var s=document.createElement('span');s.className='tag-default tag-pill';var i=document.createElement('i');i.className='ion-close-round';
var h=document.createElement('input');h.type='hidden';h.name='tag';h.value=t;
s.appendChild(i);s.appendChild(document.createTextNode(' '+t));s.appendChild(h);list.appendChild(s);}
input.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();add(input.value);input.value='';}});
list.addEventListener('click',function(e){if(e.target.tagName==='I'){e.target.parentNode.remove();}});
})();</script>`);

interface EditorValues {
  title: string;
  description: string;
  body: string;
  tags: string[];
}

function editorPage(action: string, values: EditorValues, errors: Record<string, string[]> | null): Html {
  const pills = values.tags.map(
    (t) => html`<span class="tag-default tag-pill"><i class="ion-close-round"></i> ${t}${hidden("tag", t)}</span>`,
  );
  return html`<div class="editor-page"><div class="container page"><div class="row">
    <div class="col-md-10 offset-md-1 col-xs-12">
      ${errorList(errors)}
      <form method="post" action="${action}"><fieldset>
        <fieldset class="form-group"><input type="text" class="form-control form-control-lg" name="title" placeholder="Article Title" value="${values.title}" /></fieldset>
        <fieldset class="form-group"><input type="text" class="form-control" name="description" placeholder="What's this article about?" value="${values.description}" /></fieldset>
        <fieldset class="form-group"><textarea class="form-control" rows="8" name="body" placeholder="Write your article (in markdown)">${values.body}</textarea></fieldset>
        <fieldset class="form-group">
          <input type="text" class="form-control" name="tagInput" placeholder="Enter tags" autocomplete="off" />
          <div class="tag-list" id="editor-tags">${pills}</div>
        </fieldset>
        <button class="btn btn-lg pull-xs-right btn-primary" type="submit">Publish Article</button>
      </fieldset></form>
    </div>
  </div></div></div>${TAG_SCRIPT}`;
}

function editorInput(data: FormData): EditorValues {
  const tags = data.getAll("tag").filter((t): t is string => typeof t === "string");
  tags.push(...field(data, "tagInput").split(","));
  return {
    title: field(data, "title"),
    description: field(data, "description"),
    body: field(data, "body"),
    tags: [...new Set(tags.map((t) => t.trim()).filter(Boolean))],
  };
}

const toInput = (v: EditorValues) => ({ title: v.title, description: v.description, body: v.body, tagList: v.tags });

const newArticleRoutes = {
  GET: pageRoute(async (_req, viewer) => {
    if (!viewer) return redirect("/login");
    const empty = { title: "", description: "", body: "", tags: [] };
    return page(layout("Editor — Conduit", viewer, "editor", editorPage("/editor", empty, null)));
  }),
  POST: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const values = editorInput(await form(req));
    try {
      const article = await conduit.createArticle(viewer.id, toInput(values));
      return redirect(articleHref(article.slug));
    } catch (err) {
      if (!(err instanceof AppError) || err.status !== 422) throw err;
      return page(layout("Editor — Conduit", viewer, "editor", editorPage("/editor", values, err.errors)), 422);
    }
  }),
};

const editArticleRoutes = {
  GET: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const article = await conduit.getArticle(req.params.slug!, viewer.id);
    if (article.author.username !== viewer.username) return redirect(articleHref(article.slug));
    const values = { title: article.title, description: article.description, body: article.body, tags: article.tagList };
    const action = `/editor/${encodeURIComponent(article.slug)}`;
    return page(layout("Editor — Conduit", viewer, "editor", editorPage(action, values, null)));
  }),
  POST: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const slug = req.params.slug!;
    const values = editorInput(await form(req));
    try {
      const article = await conduit.updateArticle(viewer.id, slug, toInput(values));
      return redirect(articleHref(article.slug));
    } catch (err) {
      if (!(err instanceof AppError) || err.status !== 422) throw err;
      const action = `/editor/${encodeURIComponent(slug)}`;
      return page(layout("Editor — Conduit", viewer, "editor", editorPage(action, values, err.errors)), 422);
    }
  }),
};

// ---- Article ---------------------------------------------------------------

function articleMeta(article: Article, viewer: User | null): Html {
  const author = article.author;
  const back = articleHref(article.slug);
  const own = viewer?.username === author.username;
  const actions = own
    ? html`<a class="btn btn-sm btn-outline-secondary" href="/editor/${encodeURIComponent(article.slug)}"><i class="ion-edit"></i> Edit Article</a>
        <form method="post" action="${back}/delete" style="display:inline">
          <button type="submit" class="btn btn-sm btn-outline-danger"><i class="ion-trash-a"></i> Delete Article</button>
        </form>`
    : html`${followButton(author, back)} &nbsp; ${favoriteButton(article, back, false)}`;
  return html`<div class="article-meta">
    <a href="${profileHref(author.username)}"><img src="${avatar(author.image)}" /></a>
    <div class="info">
      <a href="${profileHref(author.username)}" class="author">${author.username}</a>
      <span class="date">${formatDate(article.createdAt)}</span>
    </div>
    ${actions}
  </div>`;
}

function commentCard(comment: Comment, slug: string, viewer: User | null): Html {
  const author = comment.author;
  const del =
    viewer?.username === author.username
      ? html`<span class="mod-options"><form method="post" action="${articleHref(slug)}/comments/${comment.id}/delete" style="display:inline">
          <button type="submit" style="border:0;background:none;padding:0;color:inherit;cursor:pointer"><i class="ion-trash-a"></i></button>
        </form></span>`
      : html``;
  return html`<div class="card">
    <div class="card-block"><p class="card-text">${comment.body}</p></div>
    <div class="card-footer">
      <a href="${profileHref(author.username)}" class="comment-author"><img src="${avatar(author.image)}" class="comment-author-img" /></a>
      &nbsp;
      <a href="${profileHref(author.username)}" class="comment-author">${author.username}</a>
      <span class="date-posted">${formatDate(comment.createdAt)}</span>
      ${del}
    </div>
  </div>`;
}

const articleRoutes = {
  GET: pageRoute(async (req, viewer) => {
    const slug = req.params.slug!;
    let article: Article;
    try {
      article = await conduit.getArticle(slug, viewer?.id ?? null);
    } catch (err) {
      if (!(err instanceof AppError) || err.status !== 404) throw err;
      const missing = html`<div class="article-page"><div class="container page"><p>Article not found.</p></div></div>`;
      return page(layout("Not found — Conduit", viewer, "", missing), 404);
    }
    const comments = await conduit.listComments(slug, viewer?.id ?? null);
    const commentForm = viewer
      ? html`<form class="card comment-form" method="post" action="${articleHref(slug)}/comments">
          <div class="card-block"><textarea class="form-control" name="body" placeholder="Write a comment..." rows="3"></textarea></div>
          <div class="card-footer">
            <img src="${avatar(viewer.image)}" class="comment-author-img" />
            <button type="submit" class="btn btn-sm btn-primary">Post Comment</button>
          </div>
        </form>`
      : html`<p><a href="/login?redirect=${encodeURIComponent(articleHref(slug))}">Sign in</a> or <a href="/register?redirect=${encodeURIComponent(articleHref(slug))}">sign up</a> to add comments on this article.</p>`;
    const content = html`<div class="article-page">
      <div class="banner"><div class="container">
        <h1>${article.title}</h1>
        ${articleMeta(article, viewer)}
      </div></div>
      <div class="container page">
        <div class="row article-content"><div class="col-md-12">
          ${renderMarkdown(article.body)}
          <ul class="tag-list">${article.tagList.map((t) => html`<li class="tag-default tag-pill tag-outline">${t}</li>`)}</ul>
        </div></div>
        <hr />
        <div class="article-actions">${articleMeta(article, viewer)}</div>
        <div class="row"><div class="col-xs-12 col-md-8 offset-md-2">
          ${commentForm}
          ${comments.map((c) => commentCard(c, slug, viewer))}
        </div></div>
      </div>
    </div>`;
    return page(layout(`${article.title} — Conduit`, viewer, "", content));
  }),
};

const articleActions = {
  favorite: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const data = await form(req);
    const slug = req.params.slug!;
    await conduit.setFavorite(viewer.id, slug, field(data, "action") !== "unfavorite");
    return redirect(safePath(field(data, "redirect"), articleHref(slug)));
  }),
  remove: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    await conduit.deleteArticle(viewer.id, req.params.slug!);
    return redirect("/");
  }),
  comment: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const slug = req.params.slug!;
    const data = await form(req);
    try {
      await conduit.addComment(viewer.id, slug, { body: field(data, "body") });
    } catch (err) {
      if (!(err instanceof AppError) || err.status !== 422) throw err;
    }
    return redirect(articleHref(slug));
  }),
  deleteComment: pageRoute(async (req, viewer) => {
    if (!viewer) return redirect("/login");
    const slug = req.params.slug!;
    await conduit.deleteComment(viewer.id, slug, Number(req.params.id));
    return redirect(articleHref(slug));
  }),
};

// ---- Profile ---------------------------------------------------------------

async function profilePage(req: Req, viewer: User | null, favorites: boolean): Promise<Response> {
  const username = req.params.username!;
  let profile: Profile;
  try {
    profile = await conduit.getProfile(username, viewer?.id ?? null);
  } catch (err) {
    if (!(err instanceof AppError) || err.status !== 404) throw err;
    const missing = html`<div class="profile-page"><div class="user-info"><div class="container"><h4>Profile not found</h4></div></div></div>`;
    return page(layout("Not found — Conduit", viewer, "", missing), 404);
  }
  const url = new URL(req.url);
  const current = pageNumber(url);
  const base = favorites ? `${profileHref(profile.username)}/favorites` : profileHref(profile.username);
  const filter = favorites ? { favorited: profile.username } : { author: profile.username };
  const result = await conduit.listArticles(
    { ...filter, limit: PAGE_SIZE, offset: (current - 1) * PAGE_SIZE },
    viewer?.id ?? null,
  );
  const own = viewer?.username === profile.username;
  const action = own
    ? html`<a class="btn btn-sm btn-outline-secondary action-btn" href="/settings"><i class="ion-gear-a"></i>&nbsp; Edit Profile Settings</a>`
    : followButton(profile, base, " action-btn");
  const content = html`<div class="profile-page">
    <div class="user-info"><div class="container"><div class="row"><div class="col-xs-12 col-md-10 offset-md-1">
      <img src="${avatar(profile.image)}" class="user-img" />
      <h4>${profile.username}</h4>
      <p>${profile.bio ?? ""}</p>
      ${action}
    </div></div></div></div>
    <div class="container"><div class="row"><div class="col-xs-12 col-md-10 offset-md-1">
      <div class="articles-toggle"><ul class="nav nav-pills outline-active">
        ${navItem(profileHref(profile.username), "My Articles", !favorites)}
        ${navItem(`${profileHref(profile.username)}/favorites`, "Favorited Articles", favorites)}
      </ul></div>
      ${articleList(
        result,
        current,
        (n) => withPage(base, n),
        url.pathname + url.search,
        html`<div class="empty-feed-message">No articles are here... yet.</div>`,
      )}
    </div></div></div>
  </div>`;
  return page(layout(`${profile.username} — Conduit`, viewer, own ? "me" : "", content));
}

const followRoute = pageRoute(async (req, viewer) => {
  if (!viewer) return redirect("/login");
  const data = await form(req);
  const username = req.params.username!;
  await conduit.setFollowing(viewer.id, username, field(data, "action") !== "unfollow");
  return redirect(safePath(field(data, "redirect"), profileHref(username)));
});

// ---- Routes ----------------------------------------------------------------

export const notFoundPage = pageRoute(async (_req, viewer) =>
  page(layout("Not found — Conduit", viewer, "", errorPage("This page does not exist.")), 404),
);

export const pageRoutes = {
  "/": { GET: pageRoute((req, viewer) => home(req, viewer)) },
  "/tag/:tag": { GET: pageRoute((req, viewer) => home(req, viewer, req.params.tag)) },
  "/login": authRoutes("login"),
  "/register": authRoutes("register"),
  "/logout": { POST: async () => redirect("/", sessionCookie(null)) },
  "/settings": settingsRoutes,
  "/editor": newArticleRoutes,
  "/editor/:slug": editArticleRoutes,
  "/article/:slug": articleRoutes,
  "/article/:slug/favorite": { POST: articleActions.favorite },
  "/article/:slug/delete": { POST: articleActions.remove },
  "/article/:slug/comments": { POST: articleActions.comment },
  "/article/:slug/comments/:id/delete": { POST: articleActions.deleteComment },
  "/profile/:username": { GET: pageRoute((req, viewer) => profilePage(req, viewer, false)) },
  "/profile/:username/favorites": { GET: pageRoute((req, viewer) => profilePage(req, viewer, true)) },
  "/profile/:username/follow": { POST: followRoute },
};
