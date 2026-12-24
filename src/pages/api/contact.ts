import type { APIRoute } from 'astro';
import { PUBLIC_TURNSTILE_SITE_KEY } from 'astro:env/client';
import { CONTACT_FROM, CONTACT_TO, RESEND_API_KEY, TURNSTILE_SECRET_KEY } from 'astro:env/server';
import { handleContact } from '~/lib/send-contact';

export const prerender = false;

export const POST: APIRoute = ({ request }) =>
  handleContact(
    request,
    { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM, TURNSTILE_SECRET_KEY, PUBLIC_TURNSTILE_SITE_KEY },
    { fetch, log: console.error },
  );
