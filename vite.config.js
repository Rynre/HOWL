import base44 from "@base44/vite-plugin"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// BASE44-SEAM (build): @base44/vite-plugin injects the VITE_BASE44_* values and the editor's
// visual-edit / analytics / HMR hooks. A standalone build must drop this plugin and supply its
// own env values — nothing in src/ imports it. See docs/MIGRATION_MAP.md §2.
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      // can be removed if the code has been updated to use the new SDK imports from @base44/sdk
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      analyticsTracker: true,
      visualEditAgent: true
    }),
    react(),
  ],
  // Running the exported project with plain `vite` (outside the platform editor):
  // dev serves React as /node_modules/.vite/deps/react.js?v=<hash>, and the hash changes
  // whenever Vite re-optimizes deps — which it does on demand when it first meets
  // @base44/sdk, reached through sync.js → base44Client.js. Pinning one React and
  // pre-bundling the SDK keeps a single instance across those re-optimizations.
  // (The stale-cache half of that failure was the offline service worker, now dev-off;
  // see docs/EXPORT_CHECKLIST.md.) Both options are dev-only and harmless to the build.
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react/jsx-runtime', '@base44/sdk'],
  },
});