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
  // Written into every page as a <meta> tag, with a hash for each script and style Astro finds. frame-ancestors only works as a
  // response header, so it is in vercel.json. No 'unsafe-inline' anywhere: style="" attributes in the HTML are ignored too.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self' https://cdn.fontshare.com",
        'frame-src https://challenges.cloudflare.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: { resources: ["'self'", 'https://challenges.cloudflare.com'] },
      styleDirective: { resources: ["'self'", 'https://api.fontshare.com'] },
    },
  },
  // There is no Markdown here, and the default highlighter writes style attributes the policy would block.
  markdown: { syntaxHighlight: false },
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
