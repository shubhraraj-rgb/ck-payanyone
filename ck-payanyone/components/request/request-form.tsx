'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function RequestForm() {
  const router = useRouter()
  const [handle, setHandle]   = useState('')
  const [amount, setAmount]   = useState('')
  const [note, setNote]       = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Enter a valid amount')
      return
    }
    if (!handle.trim()) {
      setError('Enter a @handle or username')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesteeHandle: handle.replace(/^@/, ''),
          amount: amountNum,
          note: note.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = typeof data.error === 'string'
          ? data.error
          : Object.values(data.error ?? {}).flat().join(', ')
        setError(msg)
        return
      }
      setSuccess(true)
      setTimeout(() => router.push('/activity'), 1500)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 20px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>✓</div>
        <p style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--ck-green-primary)' }}>
          Request sent!
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{ padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {error && (
        <div style={{
          background: '#FFF0F0', border: '1px solid #F5A0A0', borderRadius: '8px',
          padding: '12px 16px', color: '#B00020', fontSize: '0.875rem',
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Request from
        </label>
        <div style={{
          display: 'flex', alignItems: 'center',
          border: '1px solid var(--ck-border)', borderRadius: '8px',
          padding: '12px 14px', gap: '8px', background: '#fff',
        }}>
          <span style={{ color: 'var(--ck-blue)', fontWeight: 600, fontSize: '1rem' }}>@</span>
          <input
            value={handle}
            onChange={e => setHandle(e.target.value)}
            placeholder="handle or username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            style={{
              border: 'none', outline: 'none', fontSize: '1rem',
              flex: 1, background: 'transparent',
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Amount
        </label>
        <div style={{
          display: 'flex', alignItems: 'center',
          border: '1px solid var(--ck-border)', borderRadius: '8px',
          padding: '12px 14px', gap: '8px', background: '#fff',
        }}>
          <span style={{ color: '#445566', fontWeight: 600, fontSize: '1.1rem' }}>$</span>
          <input
            type="number"
            min="0.01"
            max="2500"
            step="0.01"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            required
            style={{
              border: 'none', outline: 'none', fontSize: '1.5rem', fontWeight: 600,
              flex: 1, background: 'transparent', color: 'var(--ck-navy)',
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#445566' }}>
          Note <span style={{ fontWeight: 400, color: '#778899' }}>(optional)</span>
        </label>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="What's it for?"
          maxLength={140}
          rows={3}
          style={{
            border: '1px solid var(--ck-border)', borderRadius: '8px',
            padding: '12px 14px', fontSize: '0.9375rem', resize: 'none',
            outline: 'none', fontFamily: 'inherit',
          }}
        />
        <span style={{ fontSize: '0.75rem', color: '#778899', textAlign: 'right' }}>
          {note.length}/140
        </span>
      </div>

      <button
        type="submit"
        disabled={loading}
        style={{
          backgroundColor: loading ? '#B0C8FF' : 'var(--ck-blue)',
          color: '#fff', border: 'none', borderRadius: '24px',
          padding: '14px', fontSize: '1rem', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer',
          marginTop: '8px',
        }}
      >
        {loading ? 'Sending request…' : 'Request Money'}
      </button>
    </form>
  )
}
