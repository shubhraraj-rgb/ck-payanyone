import { MobileShell } from '@/components/mobile-shell'
import { CKLogo } from '@/components/ck-logo'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import Link from 'next/link'

export default function ForgotPasswordPage() {
  return (
    <MobileShell>
      <div style={{ padding: '48px 24px 32px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <CKLogo />
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>Reset your password</h1>
          <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Enter your email and we'll send you a reset link.</p>
        </div>
        <ForgotPasswordForm />
        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'var(--ck-muted)' }}>
          <Link href="/login" style={{ color: 'var(--ck-green-primary)', fontWeight: 600 }}>← Back to Sign In</Link>
        </p>
      </div>
    </MobileShell>
  )
}
