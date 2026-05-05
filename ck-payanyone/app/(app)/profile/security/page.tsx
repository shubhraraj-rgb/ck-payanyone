'use client'
import { useState, useEffect } from 'react'
import { AppHeader } from '@/components/app-header'

export default function SecurityPage() {
  const [devices, setDevices] = useState<any[]>([])

  async function load() {
    const res = await fetch('/api/user/devices')
    if (res.ok) setDevices(await res.json())
  }

  useEffect(() => { load() }, [])

  async function handleRevoke(id: string) {
    await fetch('/api/user/devices', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: id }),
    })
    load()
  }

  return (
    <div>
      <AppHeader title="Security & Devices" showBack />
      <div style={{ padding: '16px' }}>
        <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ck-muted)', marginBottom: '12px' }}>Active Sessions</p>
        {!devices.filter(d => !d.revokedAt).length && <p style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>No active sessions found.</p>}
        {devices.filter(d => !d.revokedAt).map(d => (
          <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid var(--ck-border)' }}>
            <div>
              <p style={{ fontWeight: 600, margin: '0 0 2px' }}>{d.deviceName ?? 'Unknown device'}</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', margin: 0 }}>{d.platform ?? ''} · {d.lastLocation ?? 'Unknown location'}</p>
            </div>
            <button onClick={() => handleRevoke(d.id)} style={{ fontSize: '0.8rem', fontWeight: 700, color: '#B00020', background: 'none', border: 'none', cursor: 'pointer' }}>Revoke</button>
          </div>
        ))}
      </div>
    </div>
  )
}
