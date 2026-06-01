/**
 * Vite Configuration — Philly Neon Beats
 *
 * WHY vite-plugin-cesium:
 *   CesiumJS requires several static assets (workers, WASM files, and
 *   default imagery tiles) to be available alongside the app bundle at a
 *   known public path (CESIUM_BASE_URL). The vite-plugin-cesium plugin
 *   automates copying these assets to the build output directory and injects
 *   the CESIUM_BASE_URL global — eliminating complex manual copy-script
 *   workarounds that are error-prone across OS environments.
 *
 * WHY Ticketmaster dev proxy:
 *   Ticketmaster's Discovery API does not emit CORS headers that permit
 *   cross-origin browser requests from http://localhost. Routing traffic
 *   through Vite's built-in HTTP proxy makes the request appear server-side,
 *   bypassing this restriction during local development. In production, an
 *   equivalent serverless edge function (e.g. Vercel API route) fulfills
 *   this role per the open issue in §6 of the product spec.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import cesium from 'vite-plugin-cesium';
export default defineConfig({
    plugins: [react(), cesium()],
    server: {
        proxy: {
            '/api/ticketmaster': {
                target: 'https://app.ticketmaster.com',
                changeOrigin: true,
                rewrite: function (path) { return path.replace(/^\/api\/ticketmaster/, '/discovery/v2'); },
            },
        },
    },
});
