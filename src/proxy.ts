import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ADMIN_COOKIE = 'eduscout_admin_session';
const CANDIDATE_COOKIE = 'eduscout_candidate_session';

export const config = {
  // Todas las páginas (excepto API y estáticos) pasan por aquí para recibir la
  // CSP con un nonce nuevo por request.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};

function buildCsp(nonce: string): string {
  const isDev = process.env.NODE_ENV === 'development';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://accounts.google.com https://accounts.gstatic.com${isDev ? " 'unsafe-eval'" : ''}`,
    // Google Identity Services inyecta su hoja de estilos para el botón.
    "style-src 'self' 'unsafe-inline' https://accounts.google.com",
    "img-src 'self' data: https:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
    // Google Identity Services renderiza el botón dentro de un iframe propio.
    "frame-src 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
}

/** Respuesta que renderiza la página con un nonce nuevo en la CSP. */
function renderWithNonce(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/alertas')) {
    const token = request.cookies.get(CANDIDATE_COOKIE)?.value;
    return token
      ? renderWithNonce(request)
      : NextResponse.redirect(new URL('/perfil', request.url));
  }

  if (pathname === '/admin/login') {
    const token = request.cookies.get(ADMIN_COOKIE)?.value;
    return token
      ? NextResponse.redirect(new URL('/admin', request.url))
      : renderWithNonce(request);
  }

  if (pathname.startsWith('/admin')) {
    const token = request.cookies.get(ADMIN_COOKIE)?.value;
    return token
      ? renderWithNonce(request)
      : NextResponse.redirect(new URL('/admin/login', request.url));
  }

  return renderWithNonce(request);
}
