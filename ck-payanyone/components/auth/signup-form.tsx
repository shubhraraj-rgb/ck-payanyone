'use client'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signupSchema } from '@/lib/schemas'

export function SignupForm() {
  const router = useRouter()
  const params = useSearchParams()
  const callbackUrl = params.get('callbackUrl')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const data = Object.fromEntries(formData)
    const parsed = signupSchema.safeParse(data)

    if (!parsed.success) {
      const firstError = Object.values(parsed.error.flatten().fieldErrors)[0]?.[0]
      setError(firstError ?? 'Invalid input')
      setLoading(false)
      return
    }

    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
    })

    const body = await res.json()
    if (!res.ok) {
      setError(typeof body.error === 'string' ? body.error : 'Signup failed. Please try again.')
      setLoading(false)
      return
    }

    const loginDest = callbackUrl
      ? `/login?registered=1&callbackUrl=${encodeURIComponent(callbackUrl)}`
      : '/login?registered=1'
    router.push(loginDest)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', borderRadius: '8px',
    border: '1px solid var(--ck-border)', fontSize: '0.875rem', outline: 'none',
    boxSizing: 'border-box', color: '#1A1A1A',
  }
  const labelStyle: React.CSSProperties = {
    fontSize: '0.75rem', fontWeight: 600, color: '#333', marginBottom: '3px', display: 'block',
  }
  const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column' }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={fieldStyle}><label style={labelStyle}>Full Name</label><input style={inputStyle} name="displayName" placeholder="Jane Smith" required /></div>
      <div style={fieldStyle}><label style={labelStyle}>Legal Name</label><input style={inputStyle} name="legalName" placeholder="Jane A. Smith" required /></div>
      <div style={fieldStyle}><label style={labelStyle}>Email</label><input style={inputStyle} name="email" type="email" placeholder="jane@example.com" required /></div>
      <div style={fieldStyle}><label style={labelStyle}>Date of Birth</label><input style={inputStyle} name="dob" type="date" required /></div>
      <div style={fieldStyle}><label style={labelStyle}>SSN Last 4</label><input style={inputStyle} name="ssnLast4" placeholder="1234" maxLength={4} pattern="\d{4}" required /></div>
      <div style={fieldStyle}><label style={labelStyle}>Password</label><input style={inputStyle} name="password" type="password" placeholder="Min 8 chars, uppercase, number, symbol" required /></div>

      {error && (
        <div style={{ padding: '8px 12px', backgroundColor: 'var(--ck-red-lt)', borderRadius: '8px', color: 'var(--ck-red)', fontSize: '0.8rem' }}>
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        style={{
          width: '100%', padding: '12px', borderRadius: '8px', border: 'none',
          backgroundColor: loading ? '#ccc' : 'var(--ck-green-primary)',
          color: '#fff', fontSize: '0.95rem', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer', marginTop: '2px',
        }}
      >
        {loading ? 'Creating account…' : 'Create Account'}
      </button>
    </form>
  )
}
