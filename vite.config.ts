import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, type Plugin} from 'vite';

const SUPABASE = 'https://xfivsdalirigtdkpwopp.supabase.co';

/**
 * Limits what a page can load or call, so injected markup has nothing to run and nowhere to
 * send data. Only added to builds: the dev server needs inline scripts for hot reload.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => {
        const api = process.env.VITE_SUPABASE_URL || SUPABASE;
        const policy = [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
          "font-src 'self' https://fonts.gstatic.com",
          "img-src 'self' data: blob: https:",
          "media-src 'self' data: blob:",
          `connect-src 'self' data: blob: ${api} ${api.replace(/^http/, 'ws')} https://geocoding-api.open-meteo.com https://nominatim.openstreetmap.org https://fonts.googleapis.com https://fonts.gstatic.com`,
          "worker-src 'self' blob:",
          "object-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
        ].join('; ');
        return [{tag: 'meta', attrs: {'http-equiv': 'Content-Security-Policy', content: policy}, injectTo: 'head-prepend'}];
      },
    },
  };
}

export default defineConfig({
  // Relative paths, so one build works at a domain root (Vercel) and in a subfolder (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  build: {
    rollupOptions: {
      output: {
        // Libraries change far less often than the app, so they keep their own cached files.
        manualChunks: {
          react: ['react', 'react-dom'],
          motion: ['motion/react'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
