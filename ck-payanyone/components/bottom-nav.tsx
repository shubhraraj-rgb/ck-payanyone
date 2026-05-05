'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/home',     label: 'Home',     icon: '🏠' },
  { href: '/send',     label: 'Pay',      icon: '↑↓' },
  { href: '/activity', label: 'Activity', icon: '📋' },
  { href: '/invest',   label: 'Invest',   icon: '📈' },
  { href: '/profile',  label: 'Profile',  icon: '👤' },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav style={{
      position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)',
      width: '100%', maxWidth: '430px',
      display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
      backgroundColor: '#fff', borderTop: '1px solid var(--ck-border)',
      height: '64px', zIndex: 50,
    }}>
      {tabs.map(tab => {
        const active = pathname.startsWith(tab.href)
        return (
          <Link key={tab.href} href={tab.href} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', gap: '2px', textDecoration: 'none',
            color: active ? 'var(--ck-blue)' : 'var(--ck-muted)',
            fontSize: '10px', fontWeight: active ? 700 : 400,
          }}>
            <span style={{ fontSize: '18px', lineHeight: 1 }}>{tab.icon}</span>
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
