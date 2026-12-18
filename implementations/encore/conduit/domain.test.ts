// Runs against a database of its own per test, provisioned by `encore test`.
import { describe, expect, test } from "bun:test";
import * as conduit from "./domain";
import { AppError } from "./domain";

async function user(name: string) {
  return conduit.registerUser({ username: name, email: `${name}@example.com`, password: "password123" });
}

describe("domain", () => {
  test("registers and logs in a user, rejecting duplicates", async () => {
    const alice = await user("alice");
    expect(alice.bio).toBeNull();
    expect((await conduit.loginUser({ email: "alice@example.com", password: "password123" })).id).toBe(alice.id);
    const dup = await user("alice").catch((e: unknown) => e);
    expect(dup).toBeInstanceOf(AppError);
    expect((dup as AppError).status).toBe(409);
  });

  test("lists articles by tag, newest first, with favorites and the feed", async () => {
    const alice = await user("alice");
    const bob = await user("bob");
    await conduit.createArticle(alice.id, { title: "First", description: "d", body: "b", tagList: ["x", "y"] });
    const second = await conduit.createArticle(alice.id, { title: "Second", description: "d", body: "b", tagList: ["x"] });
    await conduit.setFavorite(bob.id, second.slug, true);
    await conduit.setFollowing(bob.id, "alice", true);

    const byTag = await conduit.listArticles({ tag: "x" }, bob.id);
    expect(byTag.articlesCount).toBe(2);
    expect(byTag.articles.map((a) => a.title)).toEqual(["Second", "First"]);
    expect(byTag.articles[0]!.favorited).toBe(true);
    expect(byTag.articles[0]!.favoritesCount).toBe(1);
    expect(byTag.articles[0]!.author.following).toBe(true);
    expect((await conduit.listArticles({ feedOf: bob.id, limit: 1 }, bob.id)).articles).toHaveLength(1);
    expect((await conduit.listTags()).slice(0, 2)).toEqual(["x", "y"]);
  });

  test("only the author may delete an article", async () => {
    const alice = await user("alice");
    const bob = await user("bob");
    const article = await conduit.createArticle(alice.id, { title: "Mine", description: "d", body: "b" });
    const err = await conduit.deleteArticle(bob.id, article.slug).catch((e: unknown) => e);
    expect((err as AppError).status).toBe(403);
    await conduit.deleteArticle(alice.id, article.slug);
    expect((await conduit.getArticle(article.slug, null).catch((e: unknown) => e)) as AppError).toBeInstanceOf(AppError);
  });
});
