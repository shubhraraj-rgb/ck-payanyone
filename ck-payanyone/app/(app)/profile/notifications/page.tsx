'use client'
import { useState } from 'react'
import { AppHeader } from '@/components/app-header'

const PREFS = [
  { key: 'paymentReceived',   label: 'Payment received',                   defaultOn: true },
  { key: 'paymentSent',       label: 'Payment sent confirmation',           defaultOn: true },
  { key: 'requestReceived',   label: 'Money request received',              defaultOn: true },
  { key: 'paymentPending',    label: 'Payment pending (invite)',            defaultOn: true },
  { key: 'paymentClaimed',    label: 'Payment claimed',                     defaultOn: true },
  { key: 'expiryReminder',    label: 'Unclaimed payment expiry reminders',  defaultOn: true },
  { key: 'weeklySummary',     label: 'Weekly balance summary',              defaultOn: false },
]

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<Record<string, boolean>>(
    Object.fromEntries(PREFS.map(p => [p.key, p.defaultOn]))
  )

  function toggle(key: string) {
    setPrefs(prev => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div>
      <AppHeader title="Notifications" showBack />
      <div style={{ padding: '16px' }}>
        {PREFS.map(pref => (
          <div key={pref.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid var(--ck-border)' }}>
            <p style={{ fontSize: '0.95rem', margin: 0 }}>{pref.label}</p>
            <button
              onClick={() => toggle(pref.key)}
              style={{
                width: '44px', height: '24px', borderRadius: '12px', border: 'none', cursor: 'pointer',
                backgroundColor: prefs[pref.key] ? 'var(--ck-green-primary)' : '#D1DEE9',
                position: 'relative', transition: 'background-color 0.2s',
              }}
            >
              <div style={{
                width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#fff',
                position: 'absolute', top: '3px',
                left: prefs[pref.key] ? '23px' : '3px',
                transition: 'left 0.2s',
              }} />
            </button>
          </div>
        ))}
        <p style={{ fontSize: '0.8rem', color: 'var(--ck-muted)', marginTop: '16px' }}>
          Security alerts are always on and cannot be disabled.
        </p>
      </div>
    </div>
  )
}
