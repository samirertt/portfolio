import { defineConfig } from 'vite';
export default defineConfig({
  build: { outDir: 'dist-single', cssCodeSplit: false, assetsInlineLimit: 1e9, chunkSizeWarningLimit: 2000 },
});
