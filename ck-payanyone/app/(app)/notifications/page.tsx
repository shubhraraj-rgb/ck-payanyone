'use client'
import { useState, useEffect, useCallback } from 'react'
import { NotificationItem } from '@/components/notification-item'
import { AppHeader } from '@/components/app-header'

interface Notification {
  id: string
  title: string
  body: string
  isRead: boolean
  createdAt: string
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  const fetchNotifications = useCallback(() => {
    fetch('/api/notifications')
      .then(r => r.json())
      .then(d => { setNotifications(d.notifications ?? []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => { fetchNotifications() }, [fetchNotifications])

  async function markRead(opts: { ids: string[] } | { all: true }) {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    })
    fetchNotifications()
  }

  const unreadCount = notifications.filter(n => !n.isRead).length

  return (
    <div>
      <AppHeader
        title="Notifications"
        right={
          unreadCount > 0 ? (
            <button
              onClick={() => markRead({ all: true })}
              style={{ color: '#fff', fontSize: '0.8rem', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer' }}
            >
              Mark all read
            </button>
          ) : undefined
        }
      />

      {loading && (
        <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--ck-muted)', fontSize: '0.875rem' }}>Loading…</div>
      )}

      {!loading && notifications.length === 0 && (
        <div style={{ padding: '60px 16px', textAlign: 'center', color: 'var(--ck-muted)', fontSize: '0.875rem' }}>
          No notifications yet.
        </div>
      )}

      <div>
        {notifications.map(n => (
          <NotificationItem
            key={n.id}
            {...n}
            onMarkRead={(id) => markRead({ ids: [id] })}
          />
        ))}
      </div>
    </div>
  )
}
