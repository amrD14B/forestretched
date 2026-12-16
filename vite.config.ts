import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Chat calls /api/jarvis. In local dev that route lives in the Worker,
    // so forward it to `npx wrangler dev` (port 8787).
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
