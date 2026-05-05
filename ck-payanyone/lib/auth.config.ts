import type { NextAuthConfig } from 'next-auth'

// Edge-safe auth config — no Prisma, no bcrypt, no Node-only modules.
// Used by middleware. The full auth (with DB lookups) is in lib/auth.ts.
export const authConfig: NextAuthConfig = {
  providers: [], // providers with DB access are in lib/auth.ts only
  callbacks: {
    jwt({ token, user }) {
      if (user) token.userId = user.id
      return token
    },
    session({ session, token }) {
      if (token.userId) session.user.id = token.userId as string
      return session
    },
    authorized({ auth }) {
      return !!auth?.user
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
}
