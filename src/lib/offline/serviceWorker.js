// Registers the offline shell. Registration failures are ignored: the app keeps
// working online exactly as before, it just won't be launchable offline.
//
// Only the built app is cached. Under `vite` dev the module URLs carry a `?v=` hash
// that changes whenever Vite re-optimizes dependencies, and a cache-first worker
// would keep serving the previous module graph — that hands the page a second React
// instance ("Invalid hook call / Cannot read properties of null (reading 'useState')").
export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  if (!import.meta.env.PROD) {
    // Dev: make sure no shell worker is controlling the page, and drop any caches a
    // previous run left behind, so a poisoned module graph heals on reload.
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
      .then(() => (window.caches ? caches.keys() : []))
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => null);
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Offline shell unavailable:', err?.message || err);
    });
  });
}