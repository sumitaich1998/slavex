import { defineConfig } from 'vite';

// Frontend (Vite dev server on :5173) proxies /api to the express brain server (:8787).
// three/addons/* resolves natively via three's package "exports" map (-> examples/jsm/*),
// so no manual alias is required.
export default defineConfig({
  base: './',
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
