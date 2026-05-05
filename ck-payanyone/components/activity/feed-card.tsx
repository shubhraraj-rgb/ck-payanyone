import Link from 'next/link'

interface FeedCardProps {
  id: string
  otherPartyName: string
  amount: number
  note: string | null
  status: string
  direction: 'sent' | 'received'
  initiatedAt: string
}

const STATUS_BADGE: Record<string, { bg: string; color: string; label: string }> = {
  CREATED:    { bg: '#E8F0FF', color: '#1A4DBF', label: 'Created' },
  PENDING:    { bg: 'var(--ck-amber-lt)', color: '#92400E', label: 'Pending' },
  PROCESSING: { bg: '#E8F0FF', color: '#1A4DBF', label: 'Processing' },
  COMPLETED:  { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', label: 'Completed' },
  FAILED:     { bg: 'var(--ck-red-lt)', color: 'var(--ck-red)', label: 'Failed' },
  REVERSED:   { bg: 'var(--ck-purple-lt)', color: 'var(--ck-purple)', label: 'Reversed' },
  CANCELLED:  { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' },
  EXPIRED:    { bg: '#F1F5F9', color: '#64748B', label: 'Expired' },
}

export function FeedCard({ id, otherPartyName, amount, note, status, direction, initiatedAt }: FeedCardProps) {
  const badge = STATUS_BADGE[status] ?? STATUS_BADGE.CREATED
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <Link href={`/activity/${id}`} style={{ textDecoration: 'none' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid var(--ck-border)', backgroundColor: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: '#E8F0FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#1A4DBF', fontSize: '13px', flexShrink: 0 }}>
            {otherPartyName.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p style={{ margin: '0 0 2px', fontWeight: 600, fontSize: '0.9rem', color: '#1a1a2e' }}>{otherPartyName}</p>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 7px', borderRadius: '99px', backgroundColor: badge.bg, color: badge.color }}>{badge.label}</span>
              {note && <span style={{ fontSize: '11px', color: 'var(--ck-muted)' }}>{note.slice(0, 25)}</span>}
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ margin: '0 0 2px', fontWeight: 700, color: direction === 'received' ? 'var(--ck-green-dk)' : '#1a1a2e' }}>
            {direction === 'received' ? '+' : '-'}{fmt(amount)}
          </p>
          <p style={{ margin: 0, fontSize: '11px', color: 'var(--ck-muted)' }}>
            {new Date(initiatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </p>
        </div>
      </div>
    </Link>
  )
}
