import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the dashboard calls /api/... on its own origin and Vite forwards it
    // to the API, so the browser never makes a cross-origin request.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
});
