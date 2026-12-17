import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// npm run build          → dist/（一般網站部署，GitHub Pages 都用得）
// npm run build:single   → dist-single/index.html（單一檔案，方便傳畀人試玩）
export default defineConfig(({ mode }) => ({ base: './', plugins: mode === 'single' ? [viteSingleFile()] : [], build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1200 } }));
