'use client'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await fetch('/api/notifications')
      return res.json() as Promise<{ notifications: Notification[]; unreadCount: number }>
    },
  })

  const markRead = useMutation({
    mutationFn: async (opts: { ids: string[] } | { all: true }) => {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] })
      qc.invalidateQueries({ queryKey: ['notifications-count'] })
    },
  })

  const unread = data?.notifications.filter((n) => !n.isRead) ?? []

  return (
    <div className="mx-auto max-w-[430px] min-h-screen bg-white flex flex-col">
      <AppHeader
        title="Notifications"
        right={
          unread.length > 0 ? (
            <button
              onClick={() => markRead.mutate({ all: true })}
              className="text-sm font-medium"
              style={{ color: '#fff' }}
            >
              Mark all read
            </button>
          ) : undefined
        }
      />
      {isLoading && (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">Loading…</div>
      )}
      {!isLoading && !data?.notifications.length && (
        <div className="flex-1 flex flex-col items-center justify-center gap-2">
          <p className="text-gray-500 text-sm">No notifications yet.</p>
        </div>
      )}
      <div className="flex-1">
        {data?.notifications.map((n) => (
          <NotificationItem
            key={n.id}
            {...n}
            onMarkRead={(id) => markRead.mutate({ ids: [id] })}
          />
        ))}
      </div>
    </div>
  )
}
