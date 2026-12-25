import type { APIRoute } from 'astro';
// The address is only known when it is built, so this cannot be a plain file in public/.
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`);
