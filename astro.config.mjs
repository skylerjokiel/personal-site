import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { localApi } from './src/local-api.js';

export default defineConfig({
  site: 'https://skylerjokiel.com',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap()],
  devToolbar: { enabled: false },
  vite: { plugins: [localApi()] },
});
