'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { BellIcon } from 'lucide-react'

export function NotificationBell() {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await fetch('/api/notifications')
        if (res.ok) {
          const data = await res.json()
          setCount(data.unreadCount ?? 0)
        }
      } catch {}
    }
    fetchCount()
    const id = setInterval(fetchCount, 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <Link href="/notifications" aria-label={`Notifications${count > 0 ? `, ${count} unread` : ''}`} style={{ position: 'relative', padding: '4px', display: 'flex', alignItems: 'center' }}>
      <BellIcon size={22} style={{ color: '#1A1A1A' }} />
      {count > 0 && (
        <span style={{
          position: 'absolute', top: '-2px', right: '-2px',
          minWidth: '18px', height: '18px', borderRadius: '99px',
          background: '#B00020', color: '#fff',
          fontSize: '10px', fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '0 4px',
        }}>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
