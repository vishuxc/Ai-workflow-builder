import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:5000',
      '/graphql': 'http://localhost:5000',
      '/graphql-subscriptions': {
        target: 'ws://localhost:5000',
        ws: true,
      },
    },
  },
});
