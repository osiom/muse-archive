import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import observatory from './vite-plugin-observatory.mjs';

export default defineConfig({
  root: '.',
  // Root '/' for the custom domain (archive.cocoex.xyz) and local dev. GITHUB_PAGES=1 would serve
  // under the old project subpath; the deploy workflow no longer sets it (dormant, DEPLOY-1).
  base: process.env.GITHUB_PAGES ? '/museobservatory/' : '/',
  plugins: [observatory()],
  build: {
    target: 'es2018',
    outDir: 'dist',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
      },
    },
  },
  server: {
    port: 5173,
    open: true,
    headers: { 'Cache-Control': 'no-store' },
  },
});
