'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MobileShell } from '@/components/mobile-shell'
import { CKLogo } from '@/components/ck-logo'

const slides = [
  {
    headline: 'You might be here for your free credit scores…',
    body: "But that's just the start!",
  },
  {
    headline: 'Send money to anyone, instantly',
    body: 'Pay friends by @handle, phone, email, or QR code. No fees from your CK Balance.',
  },
  {
    headline: 'See all your accounts on one screen',
    body: 'CK Balance, CK Money, and Invest — all in one place.',
  },
  {
    headline: 'Your money, your way',
    body: 'Receive to your CK Balance, bank, or Invest account.',
  },
]

export default function LandingPage() {
  const [current, setCurrent] = useState(0)
  const router = useRouter()

  return (
    <MobileShell>
      <div style={{ display: 'flex', flexDirection: 'column', height: '768px', padding: '40px 24px 32px', boxSizing: 'border-box' }}>
        {/* Logo — top */}
        <CKLogo />

        {/* Messaging — vertically centered */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '16px' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#1a1a2e', lineHeight: 1.2, margin: 0 }}>
            {slides[current].headline}
          </h1>
          <p style={{ fontSize: '1rem', color: 'var(--ck-muted)', lineHeight: 1.6, margin: 0 }}>
            {slides[current].body}
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-start', gap: '8px', marginTop: '8px' }}>
            {slides.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                style={{
                  width: '8px', height: '8px', borderRadius: '50%', border: 'none', cursor: 'pointer',
                  backgroundColor: i === current ? 'var(--ck-green-primary)' : '#D1DEE9',
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>

        {/* CTAs — bottom */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button
            onClick={() => router.push('/signup')}
            style={{
              width: '100%', padding: '16px', borderRadius: '8px', border: 'none',
              backgroundColor: 'var(--ck-green-primary)', color: '#fff',
              fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
            }}
          >
            Sign Up
          </button>
          <button
            onClick={() => router.push('/login')}
            style={{
              width: '100%', padding: '16px', borderRadius: '8px',
              border: '2px solid var(--ck-green-primary)', backgroundColor: 'transparent',
              color: 'var(--ck-green-primary)', fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
            }}
          >
            Sign In
          </button>
        </div>
      </div>
    </MobileShell>
  )
}
