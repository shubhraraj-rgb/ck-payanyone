'use client'
import { useEffect, useState, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'

type ClaimState = 'idle' | 'loading' | 'success' | 'error'

function ClaimPageInner() {
  const searchParams  = useSearchParams()
  const router        = useRouter()
  const { data: session, status: sessionStatus } = useSession()

  const token = searchParams.get('token')

  const [claimState, setClaimState] = useState<ClaimState>('idle')
  const [errorMsg, setErrorMsg]     = useState<string | null>(null)
  const [amount, setAmount]         = useState<string | null>(null)
  const [senderName, setSenderName] = useState<string | null>(null)

  useEffect(() => {
    if (sessionStatus === 'loading') return
    if (!session) {
      const callbackUrl = encodeURIComponent(`/claim?token=${token ?? ''}`)
      router.replace(`/login?callbackUrl=${callbackUrl}`)
      return
    }
    if (!token) {
      setClaimState('error')
      setErrorMsg('No invite token provided. Check your invite link.')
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
        setAmount(Number(txn.amount).toFixed(2))
        setSenderName(txn.sender?.name ?? txn.sender?.handle ?? 'Someone')
        setClaimState('success')
        setTimeout(() => router.push('/home'), 3000)
      } catch {
        setErrorMsg('Network error. Please try again.')
        setClaimState('error')
      }
    }

    doClaim()
  }, [sessionStatus, session, token, router])

  const containerStyle: React.CSSProperties = {
    maxWidth: '430px', margin: '0 auto', minHeight: '100vh',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', padding: '32px 24px',
    background: 'var(--ck-navy)', color: '#fff', textAlign: 'center',
  }

  if (claimState === 'loading' || sessionStatus === 'loading') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>⏳</div>
        <p style={{ fontSize: '1.1rem', fontWeight: 600 }}>Claiming your funds…</p>
      </div>
    )
  }

  if (claimState === 'success') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '56px', marginBottom: '20px' }}>🎉</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: '0 0 8px' }}>
          ${amount} added!
        </h1>
        <p style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.8)', marginBottom: '8px' }}>
          {senderName} sent you money. It&apos;s now in your CK Balance.
        </p>
        <p style={{ fontSize: '0.875rem', color: 'rgba(255,255,255,0.5)' }}>
          Redirecting to home…
        </p>
      </div>
    )
  }

  if (claimState === 'error') {
    return (
      <div style={containerStyle}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>⚠️</div>
        <h1 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '12px' }}>
          Could not claim funds
        </h1>
        <p style={{ fontSize: '0.9375rem', color: 'rgba(255,255,255,0.8)', marginBottom: '24px' }}>
          {errorMsg}
        </p>
        <button
          onClick={() => router.push('/home')}
          style={{
            backgroundColor: 'var(--ck-blue)', color: '#fff', border: 'none',
            borderRadius: '24px', padding: '12px 32px',
            fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
          }}
        >
          Go to Home
        </button>
      </div>
    )
  }

  return (
    <div style={containerStyle}>
      <p style={{ color: 'rgba(255,255,255,0.6)' }}>Preparing claim…</p>
    </div>
  )
}

export default function ClaimPage() {
  return (
    <Suspense fallback={
      <div style={{
        maxWidth: '430px', margin: '0 auto', minHeight: '100vh',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'var(--ck-navy)', color: '#fff',
      }}>
        <p>Loading…</p>
      </div>
    }>
      <ClaimPageInner />
    </Suspense>
  )
}
