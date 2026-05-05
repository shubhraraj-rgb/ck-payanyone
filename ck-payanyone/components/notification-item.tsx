'use client'

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

interface Props {
  id: string
  title: string
  body: string
  isRead: boolean
  createdAt: string
  onMarkRead: (id: string) => void
}

export function NotificationItem({ id, title, body, isRead, createdAt, onMarkRead }: Props) {
  return (
    <button
      onClick={() => !isRead && onMarkRead(id)}
      className="w-full text-left flex items-start gap-3 px-4 py-3 border-b"
      style={{ borderColor: 'var(--ck-border)', background: isRead ? '#fff' : '#EFF6FF' }}
    >
      {!isRead && (
        <span className="mt-1.5 shrink-0 w-2 h-2 rounded-full" style={{ background: 'var(--ck-blue)' }} aria-label="Unread" />
      )}
      {isRead && <span className="mt-1.5 shrink-0 w-2 h-2" />}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--ck-navy)' }}>{title}</p>
        <p className="text-sm text-gray-600 mt-0.5">{body}</p>
        <p className="text-xs text-gray-400 mt-1">{timeAgo(createdAt)}</p>
      </div>
    </button>
  )
}
