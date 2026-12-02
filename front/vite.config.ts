import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Locally the backend runs on :3000; in Kubernetes the Ingress routes /api to it
    proxy: { '/api': 'http://localhost:3000' },
  },
});
