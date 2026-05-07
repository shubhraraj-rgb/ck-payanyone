import { Suspense } from 'react'
import { MobileShell } from '@/components/mobile-shell'
import { CKLogo } from '@/components/ck-logo'
import { SignupForm } from '@/components/auth/signup-form'
import Link from 'next/link'

export default function SignupPage() {
  return (
    <MobileShell>
      <div style={{ padding: '20px 24px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <CKLogo />
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '2px', margin: 0 }}>Create your account</h1>
          <p style={{ color: 'var(--ck-muted)', fontSize: '0.85rem', margin: 0 }}>{"It's free — no credit card required."}</p>
        </div>
        <Suspense fallback={null}><SignupForm /></Suspense>
        <p style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--ck-muted)', margin: 0 }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--ck-green-primary)', fontWeight: 600 }}>Sign In</Link>
        </p>
      </div>
    </MobileShell>
  )
}
