'use client'
import { useEffect, useState } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'

interface InviteInfo {
  amount: number
  senderName: string
  senderHandle: string | null
  note: string | null
  expiresAt: string | null
  inviteEmail: string | null
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  const diff = new Date(dateStr).getTime() - Date.now()
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
}

export function InviteLanding() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get('token')

  const [info, setInfo] = useState<InviteInfo | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (!token) {
      setState('error')
      setErrorMsg('This invite link is invalid or missing a token.')
      return
    }
    fetch(`/api/invites/preview?token=${encodeURIComponent(token)}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) { setErrorMsg(d.error); setState('error'); return }
        setInfo(d)
        setState('ready')
      })
      .catch(() => { setErrorMsg('Could not load invite details.'); setState('error') })
  }, [token])

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
  const claimUrl = `/claim?token=${token}`
  const signupUrl = `/signup?callbackUrl=${encodeURIComponent(claimUrl)}`
  const loginUrl  = `/login?callbackUrl=${encodeURIComponent(claimUrl)}`

  // ── Error ──
  if (state === 'error') {
    return (
      <div style={shell}>
        <div style={card}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>⚠️</div>
          <h1 style={{ fontWeight: 700, fontSize: '1.3rem', marginBottom: '8px', color: '#1A1A1A' }}>
            Link unavailable
          </h1>
          <p style={{ fontSize: '0.875rem', color: '#6B6C72', marginBottom: '20px', lineHeight: 1.5 }}>
            {errorMsg}
          </p>
          <Link href="/" style={btnSecondary}>Go to Credit Karma</Link>
        </div>
      </div>
    )
  }

  // ── Loading ──
  if (state === 'loading') {
    return (
      <div style={shell}>
        <div style={card}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>⏳</div>
          <p style={{ color: '#6B6C72' }}>Loading your invite…</p>
        </div>
      </div>
    )
  }

  if (!info) return null

  const days = daysUntil(info.expiresAt)

  // ── Ready ──
  return (
    <div style={shell}>
      {/* CK logo */}
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <span style={{ fontWeight: 500, color: '#6B6C72', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', display: 'block' }}>Intuit</span>
        <span style={{ fontWeight: 800, color: '#1A7B3B', fontSize: '1.6rem', display: 'block', lineHeight: 1 }}>Credit Karma</span>
      </div>

      <div style={card}>
        {/* Money visual */}
        <div style={{
          width: '72px', height: '72px', borderRadius: '50%',
          backgroundColor: '#E8F5EE', display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: '2rem', margin: '0 auto 16px',
        }}>
          💸
        </div>

        {/* Amount */}
        <p style={{ fontSize: '2.6rem', fontWeight: 800, color: '#1A7B3B', margin: '0 0 4px', textAlign: 'center', lineHeight: 1 }}>
          {fmt(info.amount)}
        </p>
        <p style={{ textAlign: 'center', color: '#6B6C72', fontSize: '0.875rem', margin: '0 0 20px' }}>
          sent to you by{' '}
          <strong style={{ color: '#1A1A1A' }}>
            {info.senderName}{info.senderHandle ? ` (@${info.senderHandle})` : ''}
          </strong>
        </p>

        {/* Note */}
        {info.note && (
          <div style={{ padding: '10px 14px', backgroundColor: '#F8FAFC', borderRadius: '8px', marginBottom: '16px', borderLeft: '3px solid #1A7B3B' }}>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#1A1A1A', fontStyle: 'italic' }}>"{info.note}"</p>
          </div>
        )}

        {/* Expiry warning */}
        {days !== null && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '8px 12px', borderRadius: '8px', marginBottom: '20px',
            backgroundColor: days <= 3 ? '#FEF3C7' : '#F8FAFC',
          }}>
            <span style={{ fontSize: '14px' }}>{days <= 3 ? '⚠️' : '🕐'}</span>
            <p style={{ margin: 0, fontSize: '0.8rem', color: days <= 3 ? '#92400E' : '#6B6C72' }}>
              {days === 0
                ? 'Expires today — claim now!'
                : days === 1
                ? 'Expires tomorrow — don\'t miss it!'
                : `Expires in ${days} days`}
            </p>
          </div>
        )}

        {/* Destination note */}
        {info.inviteEmail && (
          <p style={{ textAlign: 'center', fontSize: '0.8rem', color: '#6B6C72', margin: '0 0 20px' }}>
            Sign up or log in with <strong>{info.inviteEmail}</strong> to claim
          </p>
        )}

        {/* CTAs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Link href={signupUrl} style={btnPrimary}>
            Create account & claim {fmt(info.amount)}
          </Link>
          <Link href={loginUrl} style={btnSecondary}>
            I already have an account
          </Link>
        </div>

        <p style={{ textAlign: 'center', fontSize: '0.72rem', color: '#6B6C72', marginTop: '16px', lineHeight: 1.4 }}>
          Money will be added to your CK Balance instantly after you sign in.
          No fees, no catches.
        </p>
      </div>
    </div>
  )
}

// ── Styles ──
const shell: React.CSSProperties = {
  minHeight: '100vh',
  backgroundColor: '#F0FDF4',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '24px 16px',
}

const card: React.CSSProperties = {
  backgroundColor: '#fff',
  borderRadius: '16px',
  padding: '28px 24px',
  boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
  width: '100%',
  maxWidth: '360px',
}

const btnPrimary: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '14px',
  borderRadius: '10px',
  backgroundColor: '#1A7B3B',
  color: '#fff',
  fontWeight: 700,
  fontSize: '0.95rem',
  textAlign: 'center',
  textDecoration: 'none',
  boxSizing: 'border-box',
}

const btnSecondary: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '13px',
  borderRadius: '10px',
  border: '1.5px solid #E8EDF0',
  backgroundColor: '#fff',
  color: '#1A1A1A',
  fontWeight: 600,
  fontSize: '0.9rem',
  textAlign: 'center',
  textDecoration: 'none',
  boxSizing: 'border-box',
}
