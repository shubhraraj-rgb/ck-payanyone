'use client'
import { useState } from 'react'

interface Recipient { type: 'HANDLE' | 'EMAIL' | 'PHONE'; value: string; displayName?: string }

interface AmountInputProps {
  recipient: Recipient
  ckBalance: number
  ckMoneyBalance: number
  ckMoneyEnrolled: boolean
  hasLinkedBank: boolean
  hasLinkedDebit: boolean
  onConfirm: (amountCents: number, fundingSource: string, note: string) => void
  onBack: () => void
}

export function AmountInput({ recipient, ckBalance, ckMoneyBalance, ckMoneyEnrolled, hasLinkedBank, hasLinkedDebit, onConfirm, onBack }: AmountInputProps) {
  const [dollars, setDollars] = useState('')
  const [note, setNote] = useState('')
  const [fundingSource, setFundingSource] = useState('CK_BALANCE')

  const fmt = (n: number) => `$${n.toFixed(2)}`
  const amountCents = Math.round(parseFloat(dollars || '0') * 100)
  const valid = amountCents > 0 && amountCents <= 499900

  const sources = [
    { value: 'CK_BALANCE', label: 'CK Balance', sub: fmt(ckBalance), available: ckBalance > 0 },
    { value: 'CK_MONEY', label: 'CK Money', sub: ckMoneyEnrolled ? fmt(ckMoneyBalance) : 'Not enrolled', available: ckMoneyEnrolled && ckMoneyBalance > 0 },
    { value: 'BANK', label: 'Linked Bank', sub: 'ACH 1-3 days', available: hasLinkedBank },
    { value: 'DEBIT_CARD', label: 'Debit Card', sub: 'Instant', available: hasLinkedDebit },
  ].filter(s => s.available)

  return (
    <div style={{ padding: '20px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>←</button>
        <div>
          <p style={{ fontWeight: 700, margin: 0 }}>{recipient.displayName ?? recipient.value}</p>
          <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', margin: 0 }}>
            {recipient.type === 'HANDLE' ? `@${recipient.value}` : recipient.value}
          </p>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
          <span style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--ck-muted)' }}>$</span>
          <input
            type="number"
            value={dollars}
            onChange={e => setDollars(e.target.value)}
            placeholder="0.00"
            min="0.01"
            max="4999"
            step="0.01"
            style={{ fontSize: '2.5rem', fontWeight: 700, border: 'none', outline: 'none', width: '140px', textAlign: 'center' }}
          />
        </div>
      </div>

      <div style={{ marginBottom: '16px' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ck-muted)', display: 'block', marginBottom: '6px' }}>Note (optional)</label>
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={280} placeholder="What's it for?" style={{
          width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box',
        }} />
      </div>

      {sources.length > 0 && (
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ck-muted)', display: 'block', marginBottom: '6px' }}>Pay from</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {sources.map(s => (
              <button key={s.value} onClick={() => setFundingSource(s.value)} style={{
                display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                backgroundColor: fundingSource === s.value ? '#E8F0FF' : '#F8FAFC',
                boxShadow: `0 0 0 ${fundingSource === s.value ? 2 : 1}px ${fundingSource === s.value ? 'var(--ck-blue)' : 'var(--ck-border)'}`,
              }}>
                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{s.label}</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--ck-muted)' }}>{s.sub}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => onConfirm(amountCents, fundingSource, note)} disabled={!valid} style={{
        width: '100%', padding: '16px', borderRadius: '10px', border: 'none',
        backgroundColor: valid ? 'var(--ck-green-primary)' : '#ccc',
        color: '#fff', fontWeight: 700, fontSize: '1rem', cursor: valid ? 'pointer' : 'not-allowed',
      }}>
        Continue
      </button>
    </div>
  )
}
