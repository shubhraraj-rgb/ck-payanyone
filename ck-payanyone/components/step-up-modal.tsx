'use client'
import { useState, useEffect } from 'react'

interface StepUpModalProps {
  reason: string
  onVerified: () => void
  onCancel: () => void
}

export function StepUpModal({ reason, onVerified, onCancel }: StepUpModalProps) {
  const [code, setCode] = useState('')
  const [shownCode, setShownCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/auth/step-up', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'generate' }),
    }).then(r => r.json()).then(d => setShownCode(d.code))
  }, [])

  async function handleVerify() {
    if (code.length !== 6) { setError('Enter the 6-digit code'); return }
    setLoading(true); setError(null)
    const res = await fetch('/api/auth/step-up', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify', code }),
    })
    const data = await res.json()
    setLoading(false)
    if (data.valid) { onVerified() }
    else { setError('Incorrect code. Try again.'); setCode('') }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 200 }}>
      <div style={{ width: '100%', maxWidth: '430px', backgroundColor: '#fff', borderRadius: '20px 20px 0 0', padding: '28px 24px 40px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Confirm your identity</h2>
        <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>{reason}</p>

        {shownCode && (
          <div style={{ padding: '14px', backgroundColor: '#FFFBEB', borderRadius: '8px', marginBottom: '16px', textAlign: 'center' }}>
            <p style={{ fontSize: '0.8rem', color: '#92400E', marginBottom: '4px' }}>Your verification code (internal use only)</p>
            <p style={{ fontSize: '2rem', fontWeight: 700, letterSpacing: '0.3em', color: '#92400E', fontVariantNumeric: 'tabular-nums' }}>{shownCode}</p>
          </div>
        )}

        <input
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="Enter 6-digit code"
          style={{ width: '100%', padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1.2rem', textAlign: 'center', letterSpacing: '0.3em', marginBottom: '8px' }}
        />

        {error && <p style={{ color: '#B00020', fontSize: '0.875rem', marginBottom: '12px' }}>{error}</p>}

        <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
          <button onClick={onCancel} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: '1px solid var(--ck-border)', background: '#fff', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
          <button onClick={handleVerify} disabled={loading || code.length !== 6} style={{ flex: 1, padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: code.length === 6 ? 'var(--ck-navy)' : '#ccc', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            {loading ? 'Verifying…' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  )
}
