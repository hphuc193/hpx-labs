import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

function productionCspPlugin(): Plugin {
  return {
    name: 'hpx-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const cspMeta =
        '    <meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob: file:; media-src \'self\' data: blob: file:; font-src \'self\' data:; connect-src \'self\';" />\n';
      return html.replace('</head>', `${cspMeta}  </head>`);
    }
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), productionCspPlugin()],
  base: './',
  root: path.resolve(__dirname, 'apps/desktop/renderer'),
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: ['index.html', 'notch.html'].map((f) => path.resolve(__dirname, 'apps/desktop/renderer', f))
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'apps/desktop/renderer'),
      '@packages': path.resolve(__dirname, 'packages'),
      '@services': path.resolve(__dirname, 'services')
    }
  },
  server: {
    port: 5173
  }
});
