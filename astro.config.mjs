import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

const secret = () => envField.string({ context: 'server', access: 'secret', optional: true });

export default defineConfig({
  // Canonical URLs, sitemap and share images need the real address. It is not chosen yet, so set PUBLIC_SITE_URL when deploying.
  site: process.env.PUBLIC_SITE_URL ?? 'http://localhost:4331',
  // Pages are static. Only src/pages/api/contact.ts runs on demand. LOCAL_SERVER builds something that can be run and tested here.
  adapter: process.env.LOCAL_SERVER ? node({ mode: 'standalone' }) : vercel(),
  integrations: [sitemap()],
  // Every contact variable is optional so a build never needs secrets. Without them the endpoint answers 503 and the page says so.
  env: {
    schema: {
      RESEND_API_KEY: secret(),
      CONTACT_TO: secret(),
      CONTACT_FROM: secret(),
      TURNSTILE_SECRET_KEY: secret(),
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
});
