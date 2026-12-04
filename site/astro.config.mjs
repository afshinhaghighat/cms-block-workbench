import react from '@astrojs/react';
import { defineConfig } from 'astro/config';

// The demo imports the library straight from ../src, so the site always
// renders with exactly the code that ships in the package.
export default defineConfig({
  site: 'https://afshinhaghighat.github.io',
  base: '/cms-block-workbench',
  trailingSlash: 'ignore',
  integrations: [react()],
  vite: {
    server: { fs: { allow: ['..'] } },
  },
});
