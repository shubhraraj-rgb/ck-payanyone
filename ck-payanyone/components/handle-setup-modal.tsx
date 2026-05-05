'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

interface HandleSetupModalProps {
  isOpen: boolean
  onClose: () => void
}

export function HandleSetupModal({ isOpen, onClose }: HandleSetupModalProps) {
  const [handle, setHandle] = useState('')
  const [available, setAvailable] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!handle || handle.length < 3) { setAvailable(null); return }
    const timeout = setTimeout(async () => {
      setChecking(true)
      const res = await fetch(`/api/user/handle?handle=${handle}`)
      const data = await res.json()
      setAvailable(data.available)
      setChecking(false)
    }, 400)
    return () => clearTimeout(timeout)
  }, [handle])

  async function handleSave() {
    if (!available) return
    setSaving(true)
    setError(null)
    const res = await fetch('/api/user/handle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handle }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setSaving(false); return }
    router.refresh()
    onClose()
  }

  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 100,
    }}>
      <div style={{
        width: '100%', maxWidth: '430px', backgroundColor: '#fff',
        borderRadius: '20px 20px 0 0', padding: '28px 24px 40px',
      }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>Create your @handle</h2>
        <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem', marginBottom: '20px' }}>
          Others can find and send to you by name. You can change it once every 30 days.
        </p>

        <div style={{ position: 'relative' }}>
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--ck-muted)', fontWeight: 600 }}>@</span>
          <input
            value={handle}
            onChange={e => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            placeholder="yourhandle"
            style={{
              width: '100%', padding: '12px 16px 12px 32px',
              borderRadius: '8px', fontSize: '1rem', outline: 'none',
              border: `1px solid ${available === false ? 'var(--ck-red)' : available === true ? 'var(--ck-green-dk)' : 'var(--ck-border)'}`,
              boxSizing: 'border-box',
            }}
          />
        </div>

        {handle.length >= 3 && (
          <p style={{ fontSize: '0.8rem', marginTop: '6px', color: checking ? 'var(--ck-muted)' : available ? 'var(--ck-green-dk)' : 'var(--ck-red)' }}>
            {checking ? 'Checking...' : available ? `✓ @${handle} is available` : `✗ @${handle} is already taken`}
          </p>
        )}

        {error && <p style={{ fontSize: '0.8rem', color: 'var(--ck-red)', marginTop: '6px' }}>{error}</p>}

        <button
          onClick={handleSave}
          disabled={!available || saving}
          style={{
            width: '100%', padding: '16px', borderRadius: '8px', border: 'none',
            backgroundColor: available && !saving ? 'var(--ck-green-primary)' : '#ccc',
            color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: available ? 'pointer' : 'not-allowed',
            marginTop: '20px',
          }}
        >
          {saving ? 'Saving...' : 'Confirm Handle'}
        </button>
      </div>
    </div>
  )
}
