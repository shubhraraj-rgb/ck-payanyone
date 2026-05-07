'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

type Destination = 'CK_BALANCE' | 'CK_MONEY' | 'LINKED_BANK'

interface Props {
  txnId: string
  senderName: string
  amount: string
  ckMoneyEnrolled?: boolean
}

const DEST_OPTIONS: { value: Destination; label: string; sub: string; icon: string }[] = [
  { value: 'CK_BALANCE', label: 'CK Balance',  sub: 'Available instantly for sending',  icon: '🏦' },
  { value: 'CK_MONEY',   label: 'CK Money',    sub: 'High-yield savings account',        icon: '💰' },
  { value: 'LINKED_BANK', label: 'Bank Account', sub: 'Direct to your linked bank (1–3 days)', icon: '🏛️' },
]

export function AcceptDeclineButtons({ txnId, senderName, amount, ckMoneyEnrolled }: Props) {
  const router = useRouter()
  const [destination, setDestination] = useState<Destination>('CK_BALANCE')
  const [hasLinkedBank, setHasLinkedBank] = useState(false)
  const [loading, setLoading] = useState<'accept' | 'decline' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showDest, setShowDest] = useState(false)

  useEffect(() => {
    fetch('/api/user/funding-sources')
      .then(r => r.json())
      .then((sources: any[]) => {
        if (Array.isArray(sources) && sources.some(s => s.type === 'BANK')) {
          setHasLinkedBank(true)
        }
      })
      .catch(() => {})
  }, [])

  const availableOptions = DEST_OPTIONS.filter(opt => {
    if (opt.value === 'CK_MONEY' && !ckMoneyEnrolled) return false
    if (opt.value === 'LINKED_BANK' && !hasLinkedBank) return false
    return true
  })

  const selected = availableOptions.find(o => o.value === destination) ?? availableOptions[0]

  async function handleAccept() {
    setLoading('accept')
    setError(null)
    try {
      const res = await fetch(`/api/transactions/${txnId}/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination }),
      })
      if (!res.ok) {
        const body = await res.json()
        setError(body.error ?? 'Something went wrong.')
        setLoading(null)
        return
      }
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
      setLoading(null)
    }
  }

  async function handleDecline() {
    setLoading('decline')
    setError(null)
    try {
      const res = await fetch(`/api/transactions/${txnId}/decline`, { method: 'POST' })
      if (!res.ok) {
        const body = await res.json()
        setError(body.error ?? 'Something went wrong.')
        setLoading(null)
        return
      }
      router.refresh()
    } catch {
      setError('Network error. Please try again.')
      setLoading(null)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>

      {/* Destination selector */}
      <div>
        <p style={{ margin: '0 0 6px', fontSize: '0.75rem', fontWeight: 700, color: '#6B6C72', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Receive funds into
        </p>

        {/* Collapsed selector toggle */}
        <button
          onClick={() => setShowDest(v => !v)}
          disabled={loading !== null}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '11px 14px', borderRadius: '10px',
            border: '2px solid #1A7B3B', backgroundColor: '#E8F5EE',
            cursor: 'pointer', textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '18px' }}>{selected?.icon}</span>
            <div>
              <p style={{ margin: 0, fontWeight: 700, fontSize: '0.875rem', color: '#1A1A1A' }}>{selected?.label}</p>
              <p style={{ margin: 0, fontSize: '0.72rem', color: '#6B6C72' }}>{selected?.sub}</p>
            </div>
          </div>
          <span style={{ fontSize: '0.75rem', color: '#1A7B3B', fontWeight: 600 }}>
            {showDest ? '▲ Close' : '▼ Change'}
          </span>
        </button>

        {/* Expanded options */}
        {showDest && (
          <div style={{ marginTop: '6px', border: '1px solid var(--ck-border)', borderRadius: '10px', overflow: 'hidden' }}>
            {availableOptions.map((opt, i) => (
              <button
                key={opt.value}
                onClick={() => { setDestination(opt.value); setShowDest(false) }}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: '12px',
                  padding: '12px 14px', border: 'none', textAlign: 'left', cursor: 'pointer',
                  backgroundColor: destination === opt.value ? '#E8F5EE' : '#fff',
                  borderBottom: i < availableOptions.length - 1 ? '1px solid var(--ck-border)' : 'none',
                }}
              >
                <span style={{ fontSize: '20px' }}>{opt.icon}</span>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontWeight: 600, fontSize: '0.875rem', color: '#1A1A1A' }}>{opt.label}</p>
                  <p style={{ margin: 0, fontSize: '0.72rem', color: '#6B6C72' }}>{opt.sub}</p>
                </div>
                {destination === opt.value && (
                  <span style={{ fontSize: '14px', color: '#1A7B3B', fontWeight: 700 }}>✓</span>
                )}
              </button>
            ))}

            {!hasLinkedBank && !ckMoneyEnrolled && (
              <div style={{ padding: '10px 14px', backgroundColor: '#F8FAFC', fontSize: '0.75rem', color: '#6B6C72' }}>
                Link a bank account or enroll in CK Money to see more options.
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <div style={{ padding: '10px 12px', backgroundColor: '#FEE2E2', borderRadius: '8px', color: '#B91C1C', fontSize: '0.825rem' }}>
          {error}
        </div>
      )}

      <button
        onClick={handleAccept}
        disabled={loading !== null}
        style={{
          width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
          backgroundColor: loading ? '#ccc' : '#1A7B3B',
          color: '#fff', fontSize: '0.95rem', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer',
        }}
      >
        {loading === 'accept' ? 'Accepting…' : `Accept ${amount}`}
      </button>

      <button
        onClick={handleDecline}
        disabled={loading !== null}
        style={{
          width: '100%', padding: '14px', borderRadius: '10px',
          border: '1px solid #E8EDF0', backgroundColor: '#fff',
          color: loading ? '#aaa' : '#64748B', fontSize: '0.95rem', fontWeight: 600,
          cursor: loading ? 'not-allowed' : 'pointer',
        }}
      >
        {loading === 'decline' ? 'Declining…' : 'Decline'}
      </button>
    </div>
  )
}
