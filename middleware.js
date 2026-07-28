import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const { token } = req.nextauth;
    const { pathname } = req.nextUrl;

    // Force a password change before letting the user reach anything else.
    if (
      token?.mustChangePassword &&
      pathname !== '/change-password' &&
      !pathname.startsWith('/api/')
    ) {
      return NextResponse.redirect(new URL('/change-password', req.url));
    }

    // Only Admins may reach /admin/* pages.
    if (pathname.startsWith('/admin') && token?.role !== 'Admin') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    pages: { signIn: '/login' },
  }
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/inventory/:path*',
    '/revenue/:path*',
    '/expenses/:path*',
    '/stock/:path*',
    '/admin/:path*',
    '/change-password',
    '/api/projects/:path*',
    '/api/units/:path*',
    '/api/expenses/:path*',
    '/api/stock/:path*',
    '/api/users/:path*',
    '/api/import/:path*',
    '/api/settings/:path*',
  ],
};
