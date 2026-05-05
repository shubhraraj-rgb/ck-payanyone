'use client'
import { useRouter } from 'next/navigation'

interface SendSuccessProps {
  recipient: { displayName?: string; value: string }
  amountCents: number
  transactionId: string
}

export function SendSuccess({ recipient, amountCents, transactionId }: SendSuccessProps) {
  const router = useRouter()
  const fmt = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '48px 24px', textAlign: 'center' }}>
      <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--ck-green-lt)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', marginBottom: '20px' }}>
        ✓
      </div>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '8px' }}>Sent!</h2>
      <p style={{ fontSize: '1rem', color: 'var(--ck-muted)', marginBottom: '4px' }}>
        {fmt(amountCents)} to {recipient.displayName ?? recipient.value}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '32px' }}>
        <button onClick={() => router.push('/home')} style={{
          width: '100%', padding: '14px', borderRadius: '10px', border: 'none',
          backgroundColor: 'var(--ck-green-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer',
        }}>
          Done
        </button>
        <button onClick={() => router.push(`/activity/${transactionId}`)} style={{
          width: '100%', padding: '14px', borderRadius: '10px',
          border: '1px solid var(--ck-border)', backgroundColor: '#fff', fontWeight: 600, cursor: 'pointer',
        }}>
          View Transaction
        </button>
      </div>
    </div>
  )
}
