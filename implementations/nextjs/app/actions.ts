"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as articles from "@/lib/articles";
import { signToken } from "@/lib/auth";
import { ApiError, errorMessages } from "@/lib/errors";
import { endSession, getViewer, startSession } from "@/lib/session";
import * as users from "@/lib/users";

export type FormState = { errors: string[] };

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};

/** Runs a mutation; domain errors become form errors instead of crashing the page. */
async function attempt(run: () => Promise<void>): Promise<FormState | null> {
  try {
    await run();
    return null;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401 && error.errors.credentials) return { errors: ["email or password is invalid"] };
      return { errors: errorMessages(error.errors) };
    }
    throw error;
  }
}

async function requireViewer() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return viewer;
}

/** A same-site path to return to after signing in, from the hidden `next` field. */
function returnTo(form: FormData): string {
  const next = text(form, "next");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

/** Every mutation can change what any page shows (counts, feeds, tags): refresh all routes. */
const refreshAll = () => revalidatePath("/", "layout");

export async function loginAction(_: FormState, form: FormData): Promise<FormState> {
  const failed = await attempt(async () => {
    const { token } = await users.login({ user: { email: text(form, "email"), password: text(form, "password") } });
    await startSession(token);
  });
  if (failed) return failed;
  refreshAll();
  redirect(returnTo(form));
}

export async function registerAction(_: FormState, form: FormData): Promise<FormState> {
  const failed = await attempt(async () => {
    const { token } = await users.register({
      user: { username: text(form, "username"), email: text(form, "email"), password: text(form, "password") },
    });
    await startSession(token);
  });
  if (failed) return failed;
  refreshAll();
  redirect(returnTo(form));
}

export async function logoutAction() {
  await endSession();
  refreshAll();
  redirect("/");
}

export async function updateSettingsAction(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  let username = viewer.username;
  const failed = await attempt(async () => {
    const input: Record<string, string> = {
      image: text(form, "image"),
      username: text(form, "username"),
      bio: text(form, "bio"),
      email: text(form, "email"),
    };
    const password = text(form, "password");
    if (password) input.password = password;
    const updated = await users.updateUser(viewer.id, { user: input });
    username = updated.username;
    await startSession(await signToken(updated.id));
  });
  if (failed) return failed;
  refreshAll();
  redirect(`/profile/${encodeURIComponent(username)}`);
}

function articleInput(form: FormData) {
  let tagList: unknown = [];
  try {
    tagList = JSON.parse(text(form, "tagList") || "[]");
  } catch {
    tagList = [];
  }
  // A tag typed but not yet confirmed with Enter is published too.
  const pending = text(form, "tag").trim();
  if (pending && Array.isArray(tagList)) tagList = [...tagList, pending];
  return {
    article: {
      title: text(form, "title"),
      description: text(form, "description"),
      body: text(form, "body"),
      tagList,
    },
  };
}

export async function saveArticleAction(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const existing = text(form, "slug");
  let slug = existing;
  const failed = await attempt(async () => {
    const saved = existing
      ? await articles.updateArticle(existing, viewer.id, articleInput(form))
      : await articles.createArticle(viewer.id, articleInput(form));
    slug = saved.slug;
  });
  if (failed) return failed;
  refreshAll();
  redirect(`/article/${encodeURIComponent(slug)}`);
}

export async function deleteArticleAction(form: FormData) {
  const viewer = await requireViewer();
  await articles.deleteArticle(text(form, "slug"), viewer.id);
  refreshAll();
  redirect("/");
}

export async function favoriteAction(form: FormData) {
  const viewer = await requireViewer();
  await articles.setFavorite(text(form, "slug"), viewer.id, text(form, "favorite") === "true");
  refreshAll();
}

export async function followAction(form: FormData) {
  const viewer = await requireViewer();
  await users.setFollowing(text(form, "username"), viewer.id, text(form, "follow") === "true");
  refreshAll();
}

export async function addCommentAction(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer();
  const failed = await attempt(async () => {
    await articles.addComment(text(form, "slug"), viewer.id, { comment: { body: text(form, "body") } });
  });
  if (failed) return failed;
  refreshAll();
  return { errors: [] };
}

export async function deleteCommentAction(form: FormData) {
  const viewer = await requireViewer();
  await articles.deleteComment(text(form, "slug"), text(form, "id"), viewer.id);
  refreshAll();
}

export async function bookmarkAction(form: FormData) {
  const viewer = await requireViewer();
  const slug = text(form, "slug");
  if (text(form, "bookmark") === "true") await articles.addBookmark(slug, viewer.id);
  else await articles.removeBookmark(slug, viewer.id);
  refreshAll();
}
