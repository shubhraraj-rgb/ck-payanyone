'use client'
import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { EyeIcon, EyeOffIcon } from 'lucide-react'

export function LoginForm() {
  const router = useRouter()
  const params = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const registered = params.get('registered')

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const formData = new FormData(e.currentTarget)
    const result = await signIn('credentials', {
      email: formData.get('email') as string,
      password: formData.get('password') as string,
      redirect: false,
    })

    if (result?.error) {
      setError('Incorrect email or password. Please try again.')
      setLoading(false)
      return
    }

    const callbackUrl = params.get('callbackUrl')
    router.push(callbackUrl ?? '/home')
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', borderRadius: '8px',
    border: '1px solid var(--ck-border)', fontSize: '0.95rem', outline: 'none',
    boxSizing: 'border-box', color: '#1A1A1A',
  }
  const labelStyle: React.CSSProperties = {
    fontSize: '0.8rem', fontWeight: 600, color: '#333', marginBottom: '4px', display: 'block',
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {registered && (
        <div style={{ padding: '10px 12px', backgroundColor: 'var(--ck-green-lt)', borderRadius: '8px', color: 'var(--ck-green-dk)', fontSize: '0.825rem' }}>
          Account created! Sign in to continue.
        </div>
      )}

      <div>
        <label style={labelStyle}>Email</label>
        <input style={inputStyle} name="email" type="email" required />
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <label style={{ ...labelStyle, marginBottom: 0 }}>Password</label>
          <Link href="/forgot-password" style={{ fontSize: '0.75rem', color: 'var(--ck-green-primary)' }}>Forgot password?</Link>
        </div>
        <div style={{ position: 'relative' }}>
          <input
            style={{ ...inputStyle, paddingRight: '44px' }}
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            style={{
              position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)',
              background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
              color: 'var(--ck-muted)', display: 'flex', alignItems: 'center',
            }}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '10px 12px', backgroundColor: 'var(--ck-red-lt)', borderRadius: '8px', color: 'var(--ck-red)', fontSize: '0.825rem' }}>
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        style={{
          width: '100%', padding: '13px', borderRadius: '8px', border: 'none',
          backgroundColor: loading ? '#ccc' : 'var(--ck-green-primary)',
          color: '#fff', fontSize: '0.95rem', fontWeight: 700,
          cursor: loading ? 'not-allowed' : 'pointer', marginTop: '2px',
        }}
      >
        {loading ? 'Signing in…' : 'Sign In'}
      </button>
    </form>
  )
}
