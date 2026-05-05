import { Suspense } from 'react'
import { MobileShell } from '@/components/mobile-shell'
import { CKLogo } from '@/components/ck-logo'
import { LoginForm } from '@/components/auth/login-form'
import Link from 'next/link'

export default function LoginPage() {
  return (
    <MobileShell>
      <div style={{ padding: '48px 24px 32px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <CKLogo />
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>Welcome back</h1>
          <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Sign in to your account.</p>
        </div>
        <Suspense><LoginForm /></Suspense>
        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--ck-muted)' }}>
          New to Credit Karma?{' '}
          <Link href="/signup" style={{ color: 'var(--ck-green-primary)', fontWeight: 600 }}>Sign Up</Link>
        </p>
      </div>
    </MobileShell>
  )
}
