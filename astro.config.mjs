// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://eval.rizafahmi.com',
  output: 'static',
  trailingSlash: 'always',
  vite: {
    ssr: {
      external: ['@resvg/resvg-js'],
    },
  },
});
