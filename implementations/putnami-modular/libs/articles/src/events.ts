/** A listener the deletion of an article notifies, in the transaction of the deletion. */
export type ArticleDeletedListener = (articleId: string) => Promise<void>;

/**
 * The events of the articles domain. Another domain that keeps data about
 * articles subscribes here instead of reaching into the articles tables, and
 * the articles domain needs no knowledge of it.
 */
export class ArticleEvents {
  private readonly deleted: ArticleDeletedListener[] = [];

  onDeleted(listener: ArticleDeletedListener): void {
    this.deleted.push(listener);
  }

  async emitDeleted(articleId: string): Promise<void> {
    for (const listener of this.deleted) await listener(articleId);
  }
}
