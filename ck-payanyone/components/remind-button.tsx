'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface RemindButtonProps {
  txnId: string
  receiverName: string
  amount: string
}

export function RemindButton({ txnId, receiverName, amount }: RemindButtonProps) {
  const router = useRouter()
  const [remindState, setRemindState] = useState<'idle' | 'loading' | 'sent' | 'error'>('idle')
  const [cancelState, setCancelState] = useState<'idle' | 'confirming' | 'loading' | 'cancel_error'>('idle')

  async function handleRemind() {
    setRemindState('loading')
    try {
      const res = await fetch(`/api/transactions/${txnId}/remind`, { method: 'POST' })
      setRemindState(res.ok ? 'sent' : 'error')
    } catch {
      setRemindState('error')
    }
  }

  async function handleCancel() {
    setCancelState('loading')
    try {
      const res = await fetch(`/api/transactions/${txnId}/cancel`, { method: 'POST' })
      if (res.ok) {
        router.refresh()
      } else {
        setCancelState('cancel_error')
      }
    } catch {
      setCancelState('cancel_error')
    }
  }

  if (remindState === 'sent') {
    return (
      <div style={{
        padding: '14px 16px', borderRadius: '12px',
        backgroundColor: '#E8F5EE', textAlign: 'center',
        color: '#1A7B3B', fontWeight: 600, fontSize: '0.9rem',
      }}>
        ✓ Reminder sent to {receiverName}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <p style={{ fontSize: '0.8rem', color: '#6B6C72', textAlign: 'center', margin: 0 }}>
        {receiverName} hasn&apos;t accepted this {amount} payment yet
      </p>

      {/* Remind button */}
      <button
        onClick={handleRemind}
        disabled={remindState === 'loading'}
        style={{
          width: '100%', padding: '14px', borderRadius: '10px',
          border: '2px solid #1A7B3B', backgroundColor: 'transparent',
          color: '#1A7B3B', fontSize: '0.95rem', fontWeight: 700,
          cursor: remindState === 'loading' ? 'not-allowed' : 'pointer',
          opacity: remindState === 'loading' ? 0.6 : 1,
        }}
      >
        {remindState === 'loading' ? 'Sending…' : `Remind ${receiverName}`}
      </button>
      {remindState === 'error' && (
        <p style={{ fontSize: '0.8rem', color: '#B91C1C', textAlign: 'center', margin: 0 }}>
          Failed to send reminder. Try again.
        </p>
      )}

      {/* Cancel section */}
      {cancelState === 'confirming' ? (
        <div style={{
          border: '1.5px solid #FCA5A5', borderRadius: '10px',
          padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px',
        }}>
          <p style={{ margin: 0, fontSize: '0.85rem', color: '#1A1A1A', textAlign: 'center', fontWeight: 600 }}>
            Cancel this payment?
          </p>
          <p style={{ margin: 0, fontSize: '0.78rem', color: '#6B6C72', textAlign: 'center' }}>
            The {amount} will be returned to your balance.
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setCancelState('idle')}
              style={{
                flex: 1, padding: '10px', borderRadius: '8px',
                border: '1.5px solid #D1D5DB', backgroundColor: 'transparent',
                color: '#374151', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer',
              }}
            >
              Keep it
            </button>
            <button
              onClick={handleCancel}
              style={{
                flex: 1, padding: '10px', borderRadius: '8px',
                border: 'none', backgroundColor: '#DC2626',
                color: '#fff', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer',
              }}
            >
              Yes, cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            onClick={() => setCancelState('confirming')}
            disabled={cancelState === 'loading'}
            style={{
              width: '100%', padding: '12px', borderRadius: '10px',
              border: '1.5px solid #FCA5A5', backgroundColor: 'transparent',
              color: '#B91C1C', fontSize: '0.875rem', fontWeight: 600,
              cursor: cancelState === 'loading' ? 'not-allowed' : 'pointer',
              opacity: cancelState === 'loading' ? 0.6 : 1,
            }}
          >
            Cancel Payment
          </button>
          {cancelState === 'cancel_error' && (
            <p style={{ fontSize: '0.8rem', color: '#B91C1C', textAlign: 'center', margin: 0 }}>
              Could not cancel. Please try again.
            </p>
          )}
        </>
      )}
    </div>
  )
}
