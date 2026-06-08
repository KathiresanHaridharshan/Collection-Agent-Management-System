import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token;
    const path = req.nextUrl.pathname;

    if (!token) {
      return NextResponse.redirect(new URL('/login', req.url));
    }

    const role = token.role as string;

    // ADMINISTRATOR only paths
    if ((path.startsWith('/users') || path.startsWith('/integrations')) && role !== 'ADMINISTRATOR') {
      return NextResponse.redirect(new URL('/dashboard', req.url));
    }

    // Reports module access checks
    if (path.startsWith('/reports')) {
      const allowedRoles = ['ADMINISTRATOR', 'COLLECTION_MANAGER', 'SUPERVISOR', 'FINANCE_OFFICER', 'AUDITOR'];
      if (!allowedRoles.includes(role)) {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
    pages: {
      signIn: '/login',
    },
  }
);

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/users',
    '/users/:path*',
    '/customers',
    '/customers/:path*',
    '/cases',
    '/cases/:path*',
    '/agents',
    '/agents/:path*',
    '/payments',
    '/payments/:path*',
    '/promises',
    '/promises/:path*',
    '/routes',
    '/routes/:path*',
    '/reports',
    '/reports/:path*',
    '/integrations',
    '/integrations/:path*',
    '/notifications',
    '/notifications/:path*',
  ],
};
