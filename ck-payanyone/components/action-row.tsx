'use client'
import { useRouter } from 'next/navigation'

export function ActionRow() {
  const router = useRouter()
  const actions = [
    { label: 'Send',    icon: '↑',  href: '/send' },
    { label: 'Request', icon: '↓',  href: '/request' },
    { label: 'Scan QR', icon: '⊞',  href: '/qr/scan' },
    { label: 'My Link', icon: '🔗', href: '/qr' },
  ]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', padding: '0 16px 16px' }}>
      {actions.map(a => (
        <button key={a.label} onClick={() => router.push(a.href)} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
          background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
        }}>
          <div style={{
            width: '48px', height: '48px', borderRadius: '50%',
            backgroundColor: 'var(--ck-blue)', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.2rem',
          }}>
            {a.icon}
          </div>
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#333' }}>{a.label}</span>
        </button>
      ))}
    </div>
  )
}
