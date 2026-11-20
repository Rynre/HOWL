// Lightweight per-path registry allowing scrollable pages to expose their
// reload function so the mobile pull-to-refresh gesture can trigger it.
const handlers = new Map();

export function registerRefresh(path, fn) {
  handlers.set(path, fn);
  return () => {
    if (handlers.get(path) === fn) handlers.delete(path);
  };
}

export function getRefreshHandler(path) {
  return handlers.get(path) || null;
}