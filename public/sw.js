// Offline app shell. Keeps the built app (HTML, scripts, styles, fonts) on the
// device so an authenticated tablet can open it with no connection. API and
// backend requests are never served from here — offline data comes from the
// app's own device store, which knows what has and hasn't synced.
// v2: v1 could cache dev-server module URLs (see isStaticAsset), which pinned a stale
// React alongside the new one. Bumping the name drops that cache on activate.
const SHELL_CACHE = 'howl-shell-v2';
const SHELL_URLS = ['/', '/index.html', '/manifest.json'];

const ASSET_PATTERN = /(?:src|href)="(\/assets\/[^"]+)"/g;
const CSS_URL_PATTERN = /url\((?:'|")?(\/[^'")]+)(?:'|")?\)/g;

// Everything the shell needs to boot: the scripts and styles named by the HTML,
// plus the fonts and images those styles point at.
async function precacheShell(cache) {
  const shell = (await cache.match('/index.html')) || (await cache.match('/'));
  if (!shell) return;

  let html = '';
  try {
    html = await shell.clone().text();
  } catch {
    return;
  }

  const assets = new Set();
  for (const match of html.matchAll(ASSET_PATTERN)) assets.add(match[1]);

  await Promise.all([...assets].map((url) => cache.add(url).catch(() => null)));

  const stylesheets = [...assets].filter((url) => url.endsWith('.css'));
  for (const href of stylesheets) {
    try {
      const css = await cache.match(href);
      if (!css) continue;
      const text = await css.clone().text();
      const refs = new Set();
      for (const match of text.matchAll(CSS_URL_PATTERN)) refs.add(match[1]);
      await Promise.all([...refs].map((url) => cache.add(url).catch(() => null)));
    } catch {
      // A stylesheet that can't be read just isn't precached.
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.all(
        SHELL_URLS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
      await precacheShell(cache);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

// Dev-server modules are never cached. `/src/...`, `/@vite/...`, `/@fs/...` and
// `/node_modules/.vite/deps/...?v=hash` are rebuilt by Vite and change hash on every
// dependency re-optimization; serving them cache-first mixes two React copies.
function isDevModule(url) {
  return (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/') ||
    url.searchParams.has('v') ||
    url.searchParams.has('t')
  );
}

function isStaticAsset(url) {
  if (isDevModule(url)) return false;
  return (
    url.pathname.startsWith('/assets/') ||
    /\.(js|mjs|css|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|ico|json|webmanifest)$/i.test(url.pathname)
  );
}

// Newest version when online (so a deploy is picked up on the next launch),
// last known shell when not.
async function handleNavigation(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put('/index.html', response.clone());
    return response;
  } catch {
    const cached =
      (await cache.match(request)) || (await cache.match('/index.html')) || (await cache.match('/'));
    if (cached) return cached;
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;padding:32px;text-align:center"><h1>Not available offline</h1><p>Open HOWL once while connected to download it to this device.</p></body>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function handleStatic(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/functions/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }
  if (isStaticAsset(url)) {
    event.respondWith(handleStatic(request));
  }
});
