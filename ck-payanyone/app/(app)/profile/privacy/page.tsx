'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'

export default function PrivacyPage() {
  const [blocked, setBlocked] = useState<any[]>([])

  async function load() {
    const res = await fetch('/api/user/block')
    if (res.ok) setBlocked(await res.json())
  }

  useEffect(() => { load() }, [])

  async function handleUnblock(id: string) {
    await fetch('/api/user/block', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: id }),
    })
    load()
  }

  return (
    <div>
      <AppHeader title="Privacy & Blocked Users" showBack />
      <div style={{ padding: '16px' }}>
        <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ck-muted)', marginBottom: '12px' }}>Blocked Users</p>
        {!blocked.length && <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>No blocked users.</p>}
        {blocked.map(b => (
          <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--ck-border)' }}>
            <div>
              <p style={{ fontWeight: 600, margin: '0 0 2px' }}>{b.blocked.displayName}</p>
              <p style={{ color: 'var(--ck-muted)', fontSize: '0.8rem', margin: 0 }}>@{b.blocked.handle ?? 'no handle'}</p>
            </div>
            <button onClick={() => handleUnblock(b.blocked.id)} style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ck-blue)', background: 'none', border: 'none', cursor: 'pointer' }}>Unblock</button>
          </div>
        ))}
      </div>
    </div>
  )
}
