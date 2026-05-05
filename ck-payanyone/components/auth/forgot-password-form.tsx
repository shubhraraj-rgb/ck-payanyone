'use client'
import { useState } from 'react'

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData(e.currentTarget)
    await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: formData.get('email') }),
    })
    setSent(true)
    setLoading(false)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px', borderRadius: '8px',
    border: '1px solid var(--ck-border)', fontSize: '1rem', outline: 'none',
    boxSizing: 'border-box',
  }

  if (sent) {
    return (
      <div style={{ padding: '16px', backgroundColor: 'var(--ck-green-lt)', borderRadius: '12px', color: 'var(--ck-green-dk)' }}>
        Check your email — if an account exists, we've sent a reset link. It expires in 30 minutes.
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '4px' }}>Email address</label>
        <input style={inputStyle} name="email" type="email" required placeholder="jane@example.com" />
      </div>
      <button
        type="submit"
        disabled={loading}
        style={{
          width: '100%', padding: '16px', borderRadius: '8px', border: 'none',
          backgroundColor: loading ? '#ccc' : 'var(--ck-green-primary)',
          color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: 'pointer',
        }}
      >
        {loading ? 'Sending…' : 'Send Reset Link'}
      </button>
    </form>
  )
}
