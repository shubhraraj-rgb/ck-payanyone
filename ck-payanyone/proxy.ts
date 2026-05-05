import NextAuth from 'next-auth'
import { authConfig } from '@/lib/auth.config'

const { auth } = NextAuth(authConfig)

export default auth((req) => {
  const { nextUrl } = req
  const isAuthenticated = !!req.auth

  const isAuthPage =
    nextUrl.pathname.startsWith('/login') ||
    nextUrl.pathname.startsWith('/signup') ||
    nextUrl.pathname.startsWith('/forgot-password')

  const isPublicPage =
    nextUrl.pathname === '/' ||
    nextUrl.pathname.startsWith('/pay/') ||
    nextUrl.pathname.startsWith('/claim')

  if (!isAuthenticated && !isAuthPage && !isPublicPage) {
    return Response.redirect(new URL('/login', nextUrl))
  }

  if (isAuthenticated && isAuthPage) {
    return Response.redirect(new URL('/home', nextUrl))
  }
})

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
