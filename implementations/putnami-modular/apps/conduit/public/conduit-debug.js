// window.__conduit_debug__ of the RealWorld E2E selector contract, from the data the layout renders.
(function () {
  var node = document.getElementById('conduit-debug');
  var data = { authState: 'unavailable', user: null };
  try {
    if (node) data = JSON.parse(node.textContent || '{}');
  } catch (e) {}
  window.__conduit_debug__ = {
    getToken: function () {
      return null;
    },
    getAuthState: function () {
      return data.authState;
    },
    getCurrentUser: function () {
      return data.user;
    },
  };
})();
