'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'
import { StepUpModal } from '@/components/step-up-modal'
import { useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'

export default function CloseAccountPage() {
  const [check, setCheck] = useState<any>(null)
  const [stepUp, setStepUp] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [typed, setTyped] = useState('')
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => { fetch('/api/user/close').then(r => r.json()).then(setCheck) }, [])

  async function handleClose() {
    if (typed !== 'CLOSE') { setError('Type CLOSE to confirm'); return }
    setClosing(true); setError(null)
    const res = await fetch('/api/user/close', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmation: 'CLOSE' }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setClosing(false); return }
    await signOut({ callbackUrl: '/' })
  }

  return (
    <div>
      <AppHeader title="Close Account" showBack />
      <div style={{ padding: '20px 16px' }}>
        {check && !check.canClose && (
          <div style={{ padding: '16px', backgroundColor: '#FFFBEB', borderRadius: '12px', marginBottom: '20px', border: '1px solid #FCD34D' }}>
            <p style={{ color: '#92400E', fontWeight: 600, marginBottom: '4px' }}>Before you can close</p>
            <p style={{ color: '#92400E', fontSize: '0.875rem', margin: 0 }}>{check.reason}</p>
          </div>
        )}

        <div style={{ padding: '16px', backgroundColor: '#FFF0F0', borderRadius: '12px', marginBottom: '20px', border: '1px solid #FCA5A5' }}>
          <p style={{ color: '#B00020', fontWeight: 700, marginBottom: '4px' }}>This action is permanent</p>
          <p style={{ color: '#B00020', fontSize: '0.875rem', margin: 0 }}>
            Closing your Pay Anyone account will release your @handle, cancel pending requests, and remove your payment history. Your CK account remains active.
          </p>
        </div>

        {check?.canClose && !confirmed && (
          <button onClick={() => setStepUp(true)} style={{ width: '100%', padding: '14px', borderRadius: '8px', border: 'none', backgroundColor: '#B00020', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
            Continue to Close Account
          </button>
        )}

        {confirmed && (
          <div>
            <p style={{ fontWeight: 600, marginBottom: '8px' }}>Type <strong>CLOSE</strong> to confirm:</p>
            <input value={typed} onChange={e => setTyped(e.target.value.toUpperCase())} placeholder="CLOSE"
              style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #B00020', fontSize: '1rem', marginBottom: '12px' }} />
            {error && <p style={{ color: '#B00020', fontSize: '0.875rem', marginBottom: '12px' }}>{error}</p>}
            <button onClick={handleClose} disabled={typed !== 'CLOSE' || closing} style={{
              width: '100%', padding: '14px', borderRadius: '8px', border: 'none',
              backgroundColor: typed === 'CLOSE' && !closing ? '#B00020' : '#ccc',
              color: '#fff', fontWeight: 700, cursor: 'pointer',
            }}>
              {closing ? 'Closing account…' : 'Close My Account'}
            </button>
          </div>
        )}
      </div>

      {stepUp && (
        <StepUpModal
          reason="Confirm your identity to close your account."
          onVerified={() => { setStepUp(false); setConfirmed(true) }}
          onCancel={() => setStepUp(false)}
        />
      )}
    </div>
  )
}
