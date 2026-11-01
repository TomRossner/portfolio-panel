import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In dev, proxy API + uploads to the local content API so cookies stay same-origin (like production).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // pdf.js is big but lazy-loaded on the Resume page only.
  build: { chunkSizeWarningLimit: 800 },
  // Pre-bundle react-pdf in dev; otherwise Vite discovers it when the lazy Resume route
  // loads and does a full page reload mid-navigation.
  optimizeDeps: { include: ['react-pdf'] },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:5006',
      '/uploads': 'http://127.0.0.1:5006',
    },
  },
});
