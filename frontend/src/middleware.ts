import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const API_BASE =
  process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
const BASE_DOMAIN = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'dokanlink.ir';

const RESERVED_SUBDOMAINS = new Set(['www', 'api', 'staging', 'admin', 'platform', 'cdn']);

type HostResolution = {
  type: 'subdomain' | 'custom_domain';
  slug: string;
  hostname: string;
};

async function resolveHost(hostname: string): Promise<HostResolution | null> {
  try {
    const res = await fetch(
      `${API_BASE}/public/resolve-host?host=${encodeURIComponent(hostname)}`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { success: boolean; data: HostResolution | null };
    return json.success ? json.data : null;
  } catch {
    return null;
  }
}

function trySubdomainLocally(hostname: string): string | null {
  const suffix = `.${BASE_DOMAIN}`;
  if (!hostname.endsWith(suffix)) return null;
  const slug = hostname.slice(0, -suffix.length);
  if (!slug || slug.includes('.') || RESERVED_SUBDOMAINS.has(slug)) return null;
  return slug;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get('host')?.split(':')[0]?.toLowerCase() ?? '';

  // --- Subdomain / custom domain routing ---
  const isMainDomain =
    hostname === BASE_DOMAIN ||
    hostname === `www.${BASE_DOMAIN}` ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1';

  if (!isMainDomain && !pathname.startsWith('/api/') && !pathname.startsWith('/_next')) {
    let slug: string | null = null;

    const localSlug = trySubdomainLocally(hostname);
    if (localSlug) {
      slug = localSlug;
    } else {
      const resolved = await resolveHost(hostname);
      slug = resolved?.slug ?? null;
    }

    if (slug) {
      if (pathname === '/' || pathname === '') {
        const url = request.nextUrl.clone();
        url.pathname = `/stores/${slug}`;
        return NextResponse.rewrite(url);
      }
      if (pathname.startsWith('/products/')) {
        const url = request.nextUrl.clone();
        url.pathname = `/stores/${encodeURIComponent(slug)}${pathname}`;
        return NextResponse.rewrite(url);
      }
    }
  }

  const response = NextResponse.next();

  if (
    process.env.NEXT_PUBLIC_OWNER_ONLY_LAUNCH === 'true' &&
    /^\/admin\/settings\/(team|domains)(?:\/|$)/.test(pathname)
  ) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }
  if (/^\/(admin|signup|platform|track|search|api)(?:\/|$)/.test(pathname)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'private, no-store');
  }

  // Security headers
  response.headers.set('X-DNS-Prefetch-Control', 'on');
  if (request.nextUrl.protocol === 'https:')
    response.headers.set('Strict-Transport-Security', 'max-age=31536000');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Admin / platform route protection - check for session cookie
  const isProtectedAdmin = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isProtectedPlatform = pathname.startsWith('/platform');

  if (isProtectedAdmin || isProtectedPlatform) {
    const sessionCookie = request.cookies.get('mc_session');
    if (!sessionCookie) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads/).*)'],
};
