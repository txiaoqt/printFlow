import path from 'node:path';
import { createRequire } from 'node:module';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const require = createRequire(import.meta.url);
const resolveFromAdmin = (id: string) => require.resolve(id);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@admin', replacement: path.resolve(__dirname, 'src') },
      { find: '@shared', replacement: path.resolve(__dirname, '../src') },
      { find: /^react\/jsx-runtime$/, replacement: resolveFromAdmin('react/jsx-runtime') },
      { find: /^react\/jsx-dev-runtime$/, replacement: resolveFromAdmin('react/jsx-dev-runtime') },
      { find: /^react-dom\/client$/, replacement: resolveFromAdmin('react-dom/client') },
      { find: /^react-dom$/, replacement: resolveFromAdmin('react-dom') },
      { find: /^react$/, replacement: resolveFromAdmin('react') },
      { find: /^react-router-dom$/, replacement: resolveFromAdmin('react-router-dom') },
      { find: /^lucide-react$/, replacement: resolveFromAdmin('lucide-react') },
      { find: /^clsx$/, replacement: resolveFromAdmin('clsx') },
      { find: /^tailwind-merge$/, replacement: resolveFromAdmin('tailwind-merge') },
      { find: /^@supabase\/supabase-js$/, replacement: resolveFromAdmin('@supabase/supabase-js') },
      { find: /^motion\/react$/, replacement: resolveFromAdmin('motion/react') },
      { find: /^motion$/, replacement: resolveFromAdmin('motion') },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
    host: '0.0.0.0',
    port: 5174,
  },
});
