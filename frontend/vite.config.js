import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const extraHosts = (env.VITE_ALLOWED_DEV_HOSTS || '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);

  return {
    plugins: [react()],
    server: {
      port: 3000,
      host: true,
      // Telegram Mini App dev uses HTTPS tunnels (ngrok); hostnames change often.
      // true allows any Host header in dev only. For a fixed host list, set VITE_ALLOWED_DEV_HOSTS.
      allowedHosts:
        extraHosts.length > 0 ? ['localhost', '127.0.0.1', ...extraHosts] : true,
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:5000',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
        '/ws': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:5000',
          changeOrigin: true,
          ws: true,
        },
      },
    },
  };
});
