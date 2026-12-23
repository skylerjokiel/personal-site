import { loadCalendar } from '../src/contributions.js';

/** The contribution calendar for the GitHub window. Vercel keeps each copy for a day, so it's never much older than that. */
export async function GET() {
  const calendar = await loadCalendar();
  const headers = { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' };
  if (!calendar) return new Response('GitHub is unavailable.', { status: 502, headers: { ...headers, 'cache-control': 'no-store' } });
  return new Response(calendar, { headers: { ...headers, 'cache-control': 'public, max-age=0, s-maxage=86400' } });
}
