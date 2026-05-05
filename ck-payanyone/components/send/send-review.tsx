'use client'
import { useState } from 'react'

interface SendReviewProps {
  recipient: { type: string; value: string; displayName?: string }
  amountCents: number
  fundingSource: string
  note: string
  onConfirm: () => Promise<void>
  onBack: () => void
  isDuplicate?: boolean
  priorTxnId?: string
}

export function SendReview({ recipient, amountCents, fundingSource, note, onConfirm, onBack, isDuplicate, priorTxnId }: SendReviewProps) {
  const [sending, setSending] = useState(false)
  const fmt = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)

  const fsLabels: Record<string, string> = {
    CK_BALANCE: 'CK Balance', CK_MONEY: 'CK Money', BANK: 'Linked Bank', DEBIT_CARD: 'Debit Card',
  }
  const arrivalLabels: Record<string, string> = {
    CK_BALANCE: 'Instant', CK_MONEY: 'Instant', BANK: '1–3 business days', DEBIT_CARD: 'Instant',
  }

  async function handleSend() {
    setSending(true)
    await onConfirm()
    setSending(false)
  }

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>Confirm Payment</h2>
      </div>

      {isDuplicate && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--ck-amber-lt)', borderRadius: '10px', marginBottom: '16px', fontSize: '0.875rem', color: '#92400E' }}>
          You sent this same amount to this person recently. Are you sure you want to send again?
        </div>
      )}

      <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>To</span>
          <span style={{ fontWeight: 600 }}>{recipient.displayName ?? recipient.value}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Amount</span>
          <span style={{ fontWeight: 700, fontSize: '1.1rem' }}>{fmt(amountCents)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>From</span>
          <span style={{ fontWeight: 600 }}>{fsLabels[fundingSource] ?? fundingSource}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: note ? '12px' : 0 }}>
          <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Arrives</span>
          <span style={{ fontWeight: 600, color: 'var(--ck-green-dk)' }}>{arrivalLabels[fundingSource] ?? 'Varies'}</span>
        </div>
        {note && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Note</span>
            <span style={{ fontWeight: 600, maxWidth: '60%', textAlign: 'right', fontSize: '0.875rem' }}>{note}</span>
          </div>
        )}
      </div>

      <button onClick={handleSend} disabled={sending} style={{
        width: '100%', padding: '16px', borderRadius: '10px', border: 'none',
        backgroundColor: sending ? '#ccc' : 'var(--ck-green-primary)', color: '#fff',
        fontWeight: 700, fontSize: '1rem', cursor: sending ? 'not-allowed' : 'pointer',
      }}>
        {sending ? 'Sending…' : `Send ${fmt(amountCents)}`}
      </button>
    </div>
  )
}
