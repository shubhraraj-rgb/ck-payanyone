'use client'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { BellIcon } from 'lucide-react'

export function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: async () => {
      const res = await fetch('/api/notifications')
      return res.json() as Promise<{ unreadCount: number }>
    },
    refetchInterval: 30_000,
  })

  const count = data?.unreadCount ?? 0

  return (
    <Link href="/notifications" aria-label={`Notifications${count > 0 ? `, ${count} unread` : ''}`} className="relative p-1">
      <BellIcon className="w-6 h-6" style={{ color: 'var(--ck-navy)' }} />
      {count > 0 && (
        <span
          className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full text-white text-[10px] font-bold flex items-center justify-center px-1"
          style={{ background: '#B00020' }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
