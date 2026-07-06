import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';
const BASE_DOMAIN = process.env.NEXT_PUBLIC_BASE_DOMAIN || 'microcatalog.ir';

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
        url.pathname = pathname;
        const response = NextResponse.rewrite(url);
        response.headers.set('x-merchant-slug', slug);
        return response;
      }
    }
  }

  const response = NextResponse.next();

  // Security headers
  response.headers.set('X-DNS-Prefetch-Control', 'on');
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Admin / platform route protection - check for session cookie
  const isProtectedAdmin =
    pathname.startsWith('/admin') && pathname !== '/admin/login' && pathname !== '/admin/onboarding';
  const isProtectedPlatform = pathname.startsWith('/platform');

  if (isProtectedAdmin || isProtectedPlatform) {
    const sessionCookie = request.cookies.get('mc_session');
    if (!sessionCookie) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith('/api/')) {
    response.headers.set('Access-Control-Allow-Origin', request.headers.get('origin') || '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads/).*)'],
};