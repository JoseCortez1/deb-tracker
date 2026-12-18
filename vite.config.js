import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, Vite reenvía /api al servidor Express (npm run dev:server).
const API_TARGET = process.env.VITE_API_TARGET || 'http://localhost:3103';

export default defineConfig({
  plugins: [react()],
  build: {
    // El selector de emojis (Emoji Mart + sus datos) va en su propio chunk y se
    // carga solo al abrirlo; pesa ~110 KB gzip.
    chunkSizeWarningLimit: 600,
  },
  server: {
    allowedHosts: ['deb-tracker.educortez.com'],
    proxy: {
      '/api': API_TARGET,
    },
  },
  preview: {
    allowedHosts: ['deb-tracker.educortez.com'],
  },
});
