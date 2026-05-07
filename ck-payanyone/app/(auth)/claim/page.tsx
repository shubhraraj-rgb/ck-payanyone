'use client'
import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

type ClaimState = 'idle' | 'loading' | 'success' | 'error'

function ClaimPageInner() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { data: session, status: sessionStatus } = useSession()

  const token = searchParams.get('token')

  const [claimState, setClaimState] = useState<ClaimState>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [amount, setAmount] = useState<string | null>(null)
  const [senderName, setSenderName] = useState<string | null>(null)

  useEffect(() => {
    if (sessionStatus === 'loading') return

    if (!session) {
      // Send to the invite landing page so they see the beautiful preview first
      router.replace(`/invite?token=${token ?? ''}`)
      return
    }

    if (!token) {
      setClaimState('error')
      setErrorMsg('No invite token found. Check that you used the full link from the email or message.')
      return
    }

    async function doClaim() {
      setClaimState('loading')
      try {
        const res = await fetch('/api/invites/claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
        })
        const data = await res.json()
        if (!res.ok) {
          setErrorMsg(data.error ?? 'Could not claim funds')
          setClaimState('error')
          return
        }
        const txn = data.transaction
        setAmount(new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(txn.amount)))
        setSenderName(txn.sender?.displayName ?? txn.sender?.handle ?? 'Someone')
        setClaimState('success')
        setTimeout(() => router.push('/home'), 3500)
      } catch {
        setErrorMsg('Network error. Please try again.')
        setClaimState('error')
      }
    }

    doClaim()
  }, [sessionStatus, session, token, router])

  const containerStyle: React.CSSProperties = {
    minHeight: '100vh', display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center',
    padding: '32px 24px', backgroundColor: '#F0FDF4',
  }

  const cardStyle: React.CSSProperties = {
    backgroundColor: '#fff', borderRadius: '16px', padding: '32px 24px',
    boxShadow: '0 4px 24px rgba(0,0,0,0.08)', width: '100%', maxWidth: '360px',
    textAlign: 'center',
  }

  // Loading / redirecting
  if (claimState === 'idle' || claimState === 'loading' || sessionStatus === 'loading') {
    return (
      <div style={containerStyle}>
        <div style={cardStyle}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <p style={{ fontWeight: 600, fontSize: '1rem', color: '#1A1A1A', margin: '0 0 4px' }}>
            {claimState === 'loading' ? 'Claiming your funds…' : 'One moment…'}
          </p>
          <p style={{ fontSize: '0.85rem', color: '#6B6C72', margin: 0 }}>
            Adding money to your CK Balance
          </p>
        </div>
      </div>
    )
  }

  // Success
  if (claimState === 'success') {
    return (
      <div style={containerStyle}>
        <div style={cardStyle}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}>🎉</div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, margin: '0 0 8px', color: '#1A7B3B' }}>
            {amount} claimed!
          </h1>
          <p style={{ fontSize: '0.95rem', color: '#6B6C72', margin: '0 0 6px' }}>
            {senderName} sent you money — it's now in your CK Balance.
          </p>
          <p style={{ fontSize: '0.8rem', color: '#6B6C72', margin: 0 }}>
            Taking you home…
          </p>
        </div>
      </div>
    )
  }

  // Error
  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚠️</div>
        <h1 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '0 0 10px', color: '#1A1A1A' }}>
          Couldn't claim funds
        </h1>
        <p style={{ fontSize: '0.875rem', color: '#6B6C72', margin: '0 0 24px', lineHeight: 1.5 }}>
          {errorMsg}
        </p>
        <button onClick={() => router.push('/home')} style={{
          width: '100%', padding: '13px', borderRadius: '10px', border: 'none',
          backgroundColor: '#1A7B3B', color: '#fff', fontWeight: 700,
          fontSize: '0.95rem', cursor: 'pointer',
        }}>
          Go to Home
        </button>
      </div>
    </div>
  )
}

export default function ClaimPage() {
  return (
    <Suspense fallback={
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0FDF4' }}>
        <p style={{ color: '#6B6C72' }}>Loading…</p>
      </div>
    }>
      <ClaimPageInner />
    </Suspense>
  )
}
