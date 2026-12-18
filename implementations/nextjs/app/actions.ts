"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { signToken } from "@/lib/auth";
import { errorMessages } from "@/lib/errors";
import { clearSession, getSessionUser, setSession } from "@/lib/session";
import { login, register, updateUser } from "@/lib/services/users";
import { createArticle, deleteArticle, favorite, unfavorite, updateArticle } from "@/lib/services/articles";
import { follow, unfollow } from "@/lib/services/profiles";
import { addComment, deleteComment } from "@/lib/services/comments";

export type FormState = { errors?: string[]; values?: Record<string, string>; nonce?: number };

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

const failed = (err: unknown, values: Record<string, string>): FormState => ({
  errors: errorMessages(err),
  values,
  nonce: Date.now(),
});

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, "email") };
  try {
    const user = await login({ ...values, password: text(formData, "password") });
    await setSession(await signToken(user.id));
  } catch (err) {
    return failed(err, values);
  }
  redirect("/");
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { username: text(formData, "username"), email: text(formData, "email") };
  try {
    const user = await register({ ...values, password: text(formData, "password") });
    await setSession(await signToken(user.id));
  } catch (err) {
    return failed(err, values);
  }
  redirect("/");
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const current = await requireUser();
  const values = {
    image: text(formData, "image"),
    username: text(formData, "username"),
    bio: text(formData, "bio"),
    email: text(formData, "email"),
  };
  const password = text(formData, "password");
  let username: string;
  try {
    const user = await updateUser(current.id, { ...values, ...(password ? { password } : {}) });
    username = user.username;
  } catch (err) {
    return failed(err, values);
  }
  redirect(`/profile/${encodeURIComponent(username)}`);
}

export async function saveArticleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const values = {
    title: text(formData, "title"),
    description: text(formData, "description"),
    body: text(formData, "body"),
    tagList: text(formData, "tagList"),
  };
  let tagList: string[] = [];
  try {
    const parsed: unknown = JSON.parse(values.tagList || "[]");
    if (Array.isArray(parsed)) tagList = parsed.filter((t): t is string => typeof t === "string");
  } catch {
    tagList = [];
  }
  const existing = text(formData, "slug");
  let slug: string;
  try {
    const input = { title: values.title, description: values.description, body: values.body, tagList };
    const article = existing
      ? await updateArticle(existing, input, user.id)
      : await createArticle(input, user.id);
    slug = article.slug;
  } catch (err) {
    return failed(err, values);
  }
  redirect(`/article/${slug}`);
}

export async function deleteArticleAction(slug: string) {
  const user = await requireUser();
  await deleteArticle(slug, user.id);
  redirect("/");
}

export async function toggleFavoriteAction(slug: string, favorited: boolean) {
  const user = await requireUser();
  await (favorited ? unfavorite(slug, user.id) : favorite(slug, user.id));
  refresh();
}

export async function toggleFollowAction(username: string, following: boolean) {
  const user = await requireUser();
  await (following ? unfollow(username, user.id) : follow(username, user.id));
  refresh();
}

export async function addCommentAction(slug: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  try {
    await addComment(slug, { body: text(formData, "body") }, user.id);
  } catch (err) {
    return failed(err, {});
  }
  refresh();
  return {};
}

export async function deleteCommentAction(slug: string, id: number) {
  const user = await requireUser();
  await deleteComment(slug, id, user.id);
  refresh();
}
