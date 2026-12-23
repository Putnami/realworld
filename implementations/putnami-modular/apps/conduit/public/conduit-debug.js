// The debug interface of the RealWorld E2E contract. The session token lives in
// an httpOnly cookie, so getToken() answers null; the user comes from the page.
(() => {
  const readUser = () => {
    const raw = document.getElementById('conduit-session')?.getAttribute('data-user');
    if (!raw) return null;
    try {
      return { ...JSON.parse(raw), token: null };
    } catch {
      return null;
    }
  };
  window.__conduit_debug__ = {
    getToken: () => null,
    getAuthState: () => (readUser() ? 'authenticated' : 'unauthenticated'),
    getCurrentUser: () => readUser(),
  };
})();
