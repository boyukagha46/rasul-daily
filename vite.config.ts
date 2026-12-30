import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Generates `precache-manifest.json` in `dist/` with every built asset path
 * (relative `./...`) plus a unique build version so `sw.js` can precache
 * hashed Vite JS/CSS bundles cleanly under any GitHub Pages base path.
 */
function precacheManifestPlugin(): Plugin {
  return {
    name: 'precache-manifest',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = new Set<string>([
        './',
        './index.html',
        './manifest.webmanifest',
        './favicon.svg',
        './icons/icon-192.png',
        './icons/icon-512.png',
        './icons/apple-touch-icon.png',
        './icons/badge-72.png',
      ]);

      for (const fileName of Object.keys(bundle)) {
        if (fileName.endsWith('.map')) continue;
        assets.add(`./${fileName}`);
      }

      const payload = {
        version: `segodnya-${Date.now().toString(36)}`,
        urls: Array.from(assets),
      };

      this.emitFile({
        type: 'asset',
        fileName: 'precache-manifest.json',
        source: JSON.stringify(payload, null, 2),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), precacheManifestPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
