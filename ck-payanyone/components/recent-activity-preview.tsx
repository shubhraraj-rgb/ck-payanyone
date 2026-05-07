import Link from 'next/link'
import { TransactionStatus } from '@prisma/client'

interface TxPreview {
  id: string
  otherPartyName: string
  amount: number
  note: string | null
  status: TransactionStatus
  direction: 'sent' | 'received'
  initiatedAt: string
}

const STATUS_BADGE: Record<TransactionStatus, { bg: string; color: string; label: string }> = {
  CREATED:    { bg: '#E8F5EE', color: '#1A7B3B', label: 'Created' },
  PENDING:    { bg: 'var(--ck-amber-lt)', color: '#92400E', label: 'Pending' },
  PROCESSING: { bg: '#E8F5EE', color: '#1A7B3B', label: 'Processing' },
  COMPLETED:  { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', label: 'Completed' },
  FAILED:     { bg: 'var(--ck-red-lt)', color: 'var(--ck-red)', label: 'Failed' },
  REVERSED:   { bg: 'var(--ck-purple-lt)', color: 'var(--ck-purple)', label: 'Reversed' },
  CANCELLED:  { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' },
  EXPIRED:    { bg: '#F1F5F9', color: '#64748B', label: 'Expired' },
}

export function RecentActivityPreview({ transactions }: { transactions: TxPreview[] }) {
  if (!transactions.length) {
    return (
      <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--ck-muted)', fontSize: '0.875rem' }}>
        No transactions yet. Send money to get started!
      </div>
    )
  }

  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  return (
    <div style={{ padding: '0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <p style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--ck-muted)', margin: 0 }}>
          Recent
        </p>
        <Link href="/activity" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--ck-green-primary)', textDecoration: 'none' }}>
          See all
        </Link>
      </div>
      {transactions.map(tx => {
        const badge = STATUS_BADGE[tx.status]
        const isPending = tx.status === 'PENDING' || tx.status === 'CREATED'
        return (
          <Link
            key={tx.id}
            href={`/activity/${tx.id}`}
            style={{ textDecoration: 'none', display: 'block' }}
          >
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '12px 0', borderBottom: '1px solid var(--ck-border)',
              backgroundColor: 'transparent',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{
                  width: '36px', height: '36px', borderRadius: '50%',
                  backgroundColor: '#E8F5EE', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: '13px', fontWeight: 700, color: '#1A7B3B',
                  flexShrink: 0,
                }}>
                  {tx.otherPartyName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p style={{ fontWeight: 600, fontSize: '0.875rem', margin: '0 0 2px', color: '#1A1A1A' }}>{tx.otherPartyName}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '1px 7px', borderRadius: '99px', backgroundColor: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                    {tx.note && <span style={{ fontSize: '11px', color: 'var(--ck-muted)' }}>{tx.note.slice(0, 30)}</span>}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: tx.direction === 'received' ? '#1A7B3B' : '#1A1A1A', margin: 0 }}>
                  {tx.direction === 'received' ? '+' : '-'}{fmt(tx.amount)}
                </p>
                {isPending && tx.direction === 'received' && (
                  <span style={{ fontSize: '9px', fontWeight: 700, color: '#fff', backgroundColor: '#1A7B3B', padding: '1px 6px', borderRadius: '99px' }}>
                    TAP TO ACCEPT
                  </span>
                )}
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
