import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  build: { license: { fileName: 'licenses.txt' } },
  plugins: [tailwindcss(), sveltekit({ adapter: adapter(), paths: { base: '/vidcomp' } })],
  optimizeDeps: { include: ['mediabunny'], exclude: ['@ffmpeg/ffmpeg'] }
});
