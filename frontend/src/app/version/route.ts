export const dynamic = 'force-dynamic';

export function GET(): Response {
  const revision = process.env.DOKANLINK_RELEASE_SHA;
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  return revision && /^[0-9a-f]{40}$/.test(revision)
    ? Response.json({ revision }, { headers })
    : new Response(null, { status: 404, headers });
}
