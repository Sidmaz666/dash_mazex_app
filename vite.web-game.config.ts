import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

// Builds the legacy web game (in `_app/`) into deterministic, Metro-bundleable assets.
// Output goes to `assets/web-game/` so it can be shipped offline and loaded via WebView.
export default defineConfig({
  root: path.join(__dirname, '_app'),
  base: './',
  plugins: [react()],
  build: {
    // Inline font files into CSS so the game stays fully offline even when we inline CSS into srcDoc/WebView.
    assetsInlineLimit: 1024 * 1024,
    outDir: path.join(__dirname, 'assets', 'web-game'),
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: path.join(__dirname, '_app', 'index.html'),
      output: {
        // Use non-.js extensions so Metro doesn’t try to treat the bundle as source code.
        entryFileNames: 'assets/app.bundle',
        chunkFileNames: 'assets/chunk-[name].bundle',
        assetFileNames: 'assets/[name][extname]',
        inlineDynamicImports: true,
      },
    },
  },
});


