import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { type Application, application } from '@putnami/application';
import { provision, sql } from '@putnami/database';
import { type ArticleDeletedListener, type ArticleRef, ArticleService } from 'articles';
import { conduitError, errorMessages } from 'identity';
import { type Profile, ProfileService } from 'profiles';
import { CommentService, commentsModule } from '../src';

/** The articles and profiles domains, faked: comments only reaches them through their services. */
class FakeArticles {
  readonly refs = new Map<string, ArticleRef>();
  readonly listeners: ArticleDeletedListener[] = [];
  add(slug: string): ArticleRef {
    const ref = { id: crypto.randomUUID(), slug, authorId: crypto.randomUUID() };
    this.refs.set(slug, ref);
    return ref;
  }
  async ref(slug: string) {
    const ref = this.refs.get(slug);
    if (!ref) throw conduitError(404, 'article', 'not found');
    return ref;
  }
  onArticleDeleted(listener: ArticleDeletedListener) {
    this.listeners.push(listener);
  }
  async delete(slug: string) {
    const ref = await this.ref(slug);
    for (const listener of this.listeners) await listener(ref);
    this.refs.delete(slug);
  }
}

class FakeProfiles {
  async profilesFor(ids: readonly string[]) {
    return new Map<string, Profile>(
      ids.map((id) => [id, { username: `user-${id.slice(0, 4)}`, bio: null, image: null, following: false }]),
    );
  }
}

let db: Awaited<ReturnType<typeof provision>>;
let app: Application;
let comments: CommentService;
const articles = new FakeArticles();

beforeAll(async () => {
  db = await provision();
  app = application()
    .use(sql())
    .provide(ArticleService, () => articles as unknown as ArticleService)
    .provide(ProfileService, () => new FakeProfiles() as unknown as ProfileService)
    .use(commentsModule);
  await app.start();
  comments = app.context.get(CommentService);
}, 120_000);

afterAll(async () => {
  await app?.stop();
  await db?.cleanup();
});

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return errorMessages(error);
  }
  throw new Error('expected a refusal');
};

describe('CommentService', () => {
  it('adds comments with integer ids and lists them oldest first', async () => {
    articles.add('first');
    const author = crypto.randomUUID();
    const one = await comments.add(author, 'first', 'One');
    const two = await comments.add(author, 'first', 'Two');
    expect(Number.isInteger(one.id)).toBe(true);
    expect(Object.keys(one).sort()).toEqual(['author', 'body', 'createdAt', 'id', 'updatedAt']);
    expect((await comments.list('first')).map((c) => c.id)).toEqual([one.id, two.id]);
  });

  it('refuses a blank body, an unknown article and an unknown comment', async () => {
    articles.add('second');
    expect(await refusal(comments.add(crypto.randomUUID(), 'second', ' '))).toEqual(["body can't be blank"]);
    expect(await refusal(comments.list('missing'))).toEqual(['article not found']);
    expect(await refusal(comments.delete(crypto.randomUUID(), 'second', 999_999))).toEqual(['comment not found']);
  });

  it("lets only a comment's author delete it", async () => {
    articles.add('third');
    const author = crypto.randomUUID();
    const comment = await comments.add(author, 'third', 'Mine');
    expect(await refusal(comments.delete(crypto.randomUUID(), 'third', comment.id))).toEqual(['comment forbidden']);
    await comments.delete(author, 'third', comment.id);
    expect(await comments.list('third')).toEqual([]);
  });

  it('removes the comments of an article when the article is deleted', async () => {
    articles.add('fourth');
    articles.add('kept');
    await comments.add(crypto.randomUUID(), 'fourth', 'Gone soon');
    await comments.add(crypto.randomUUID(), 'kept', 'Stays');
    const fourth = await articles.ref('fourth');
    await articles.delete('fourth');
    articles.refs.set('fourth', fourth);
    expect(await comments.list('fourth')).toEqual([]);
    expect(await comments.list('kept')).toHaveLength(1);
  });
});
