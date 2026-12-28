// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.SITE_URL || 'https://capy.ai.id',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    ssr: {
      external: ['@resvg/resvg-js'],
    },
  },
});
