import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

function portalDevelopmentRoutes() {
  const views = {
    '/store': 'store',
    '/blog': 'blog',
    '/team': 'team',
    '/account': 'account',
    '/staff': 'staff',
  };
  return {
    name: 'farmcox-portal-development-routes',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== 'GET' || !req.headers.accept?.includes('text/html')) return next();
        const url = new URL(req.url || '/', 'http://localhost');
        let view = views[url.pathname];
        let slug = '';
        if (url.pathname.startsWith('/pages/')) {
          view = 'page';
          try { slug = decodeURIComponent(url.pathname.slice('/pages/'.length)); } catch { return next(); }
        } else if (url.pathname.startsWith('/posts/')) {
          view = 'post';
          try { slug = decodeURIComponent(url.pathname.slice('/posts/'.length)); } catch { return next(); }
        }
        if (!view) return next();
        const params = new URLSearchParams(url.search);
        params.set('view', view);
        if (slug) params.set('slug', slug);
        req.url = `/portal.html?${params.toString()}`;
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL || '';
  const publicKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '';
  return {
    plugins: [react(), portalDevelopmentRoutes()],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(publicKey),
      'import.meta.env.VITE_ADMIN_EMAIL': JSON.stringify((env.ADMIN_EMAIL || '').trim().toLowerCase()),
    },
    build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), admin: resolve(__dirname, 'admin.html'), inbox: resolve(__dirname, 'inbox.html'), portal: resolve(__dirname, 'portal.html') } } },
  };
});
