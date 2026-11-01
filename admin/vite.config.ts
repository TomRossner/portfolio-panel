import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In dev, proxy API + uploads to the local content API so cookies stay same-origin (like production).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // pdf.js is big but lazy-loaded on the Resume page only.
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // The pdf.js worker ships as .mjs. Many nginx installs (incl. Ubuntu's 1.24) have no MIME
        // mapping for .mjs and serve it as application/octet-stream, which browsers refuse to run
        // as a module worker. Emitting it as .js makes it work on any web server.
        assetFileNames: (asset) =>
          asset.names.some((n) => n.endsWith('.mjs')) ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]',
      },
    },
  },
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
