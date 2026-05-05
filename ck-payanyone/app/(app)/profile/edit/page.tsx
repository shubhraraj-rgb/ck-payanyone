'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'
import { useRouter } from 'next/navigation'

export default function EditProfilePage() {
  const [displayName, setDisplayName] = useState('')
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetch('/api/user/profile').then(r => r.json()).then(d => setDisplayName(d.displayName ?? ''))
  }, [])

  async function handleSave() {
    setSaving(true)
    await fetch('/api/user/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName }),
    })
    setSaving(false)
    setSuccess(true)
    setTimeout(() => router.push('/profile'), 1000)
  }

  return (
    <div>
      <AppHeader title="Edit Profile" showBack />
      <div style={{ padding: '24px 16px' }}>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '6px' }}>Display Name</label>
          <input
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--ck-border)', fontSize: '1rem' }}
          />
        </div>
        {success && <p style={{ color: '#1F7A1F', fontSize: '0.875rem', marginBottom: '12px' }}>Saved!</p>}
        <button
          onClick={handleSave}
          disabled={saving}
          style={{
            width: '100%', padding: '14px', borderRadius: '8px', border: 'none',
            backgroundColor: saving ? '#ccc' : 'var(--ck-green-primary)',
            color: '#fff', fontWeight: 700, cursor: 'pointer',
          }}
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  )
}
