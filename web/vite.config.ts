import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// dev: 5173；/api 代理到 koa(4000)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
