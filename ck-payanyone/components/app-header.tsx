'use client'
import { useRouter } from 'next/navigation'
import { NotificationBell } from '@/components/notification-bell'

interface AppHeaderProps {
  title: string
  showBack?: boolean
  /** Custom right-side content. Replaces the default NotificationBell when provided. */
  right?: React.ReactNode
  /** @deprecated use `right` instead */
  rightAction?: React.ReactNode
}

export function AppHeader({ title, showBack, right, rightAction }: AppHeaderProps) {
  const router = useRouter()
  const rightSlot = right ?? rightAction ?? <NotificationBell />
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 40,
      backgroundColor: '#fff',
      borderBottom: '1px solid #E8EDF0',
      padding: '14px 20px',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      minHeight: '56px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {showBack && (
          <button onClick={() => router.back()} style={{
            background: 'none', border: 'none', color: '#1A1A1A',
            fontSize: '20px', cursor: 'pointer', padding: '0 4px',
          }}>←</button>
        )}
        <h1 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1A1A1A' }}>{title}</h1>
      </div>
      <div>{rightSlot}</div>
    </header>
  )
}
