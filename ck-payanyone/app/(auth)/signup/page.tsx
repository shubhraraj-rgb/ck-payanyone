import { MobileShell } from '@/components/mobile-shell'
import { CKLogo } from '@/components/ck-logo'
import { SignupForm } from '@/components/auth/signup-form'
import Link from 'next/link'

export default function SignupPage() {
  return (
    <MobileShell>
      <div style={{ padding: '48px 24px 32px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <CKLogo />
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>Create your account</h1>
          <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>It's free — no credit card required.</p>
        </div>
        <SignupForm />
        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--ck-muted)' }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: 'var(--ck-green-primary)', fontWeight: 600 }}>Sign In</Link>
        </p>
      </div>
    </MobileShell>
  )
}
