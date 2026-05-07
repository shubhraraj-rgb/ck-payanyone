'use client'
import { useRouter } from 'next/navigation'

const PayIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14M5 12l7-7 7 7"/>
  </svg>
)
const TransferIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 16V4m0 0L3 8m4-4l4 4"/>
    <path d="M17 8v12m0 0l4-4m-4 4l-4-4"/>
  </svg>
)
const ScanIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
    <rect x="3" y="14" width="7" height="7" rx="1"/>
    <path d="M14 14h2v2h-2zM18 14h3M14 18v3M18 18h3v3h-3z"/>
  </svg>
)
const LinkIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
  </svg>
)

export function ActionRow() {
  const router = useRouter()
  const actions = [
    { label: 'Pay',      Icon: PayIcon,      href: '/pay' },
    { label: 'Transfer', Icon: TransferIcon, href: '/transfer' },
    { label: 'Scan QR',  Icon: ScanIcon,     href: '/qr/scan' },
    { label: 'My Link',  Icon: LinkIcon,     href: '/qr' },
  ]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px', padding: '8px 16px 20px' }}>
      {actions.map(({ label, Icon, href }) => (
        <button key={label} onClick={() => router.push(href)} style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px',
          background: 'none', border: 'none', cursor: 'pointer', padding: '4px',
        }}>
          <div style={{
            width: '52px', height: '52px', borderRadius: '50%',
            backgroundColor: '#1A7B3B', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(26,123,59,0.3)',
          }}>
            <Icon />
          </div>
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#1A1A1A' }}>{label}</span>
        </button>
      ))}
    </div>
  )
}
