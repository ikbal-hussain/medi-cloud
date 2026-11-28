import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app calls the API at /api on its own origin, so the session cookie is same-site. In development Vite forwards
// /api to the API (API_PROXY_TARGET, default the API's `npm run dev` port); Netlify and nginx do the same when deployed.
const apiTarget = process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    proxy: { '/api': { target: apiTarget } },
  },
  preview: {
    proxy: { '/api': { target: apiTarget } },
  },
});
