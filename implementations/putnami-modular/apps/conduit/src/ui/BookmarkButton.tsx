import { CsrfInput } from '@putnami/web';

/** The private bookmark toggle of an article page, for a signed-in user. */
export function BookmarkButton({ bookmarked }: { bookmarked: boolean }) {
  return (
    <form method='post' className='article-bookmark'>
      <CsrfInput />
      <button
        data-testid='bookmark-button'
        className={bookmarked ? 'btn btn-sm btn-secondary' : 'btn btn-sm btn-outline-secondary'}
        type='submit'
        name='intent'
        value={bookmarked ? 'unbookmark' : 'bookmark'}
      >
        {bookmarked ? 'Unbookmark' : 'Bookmark'}
      </button>
    </form>
  );
}
