import { auth } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import { getTransactionById } from '@/lib/db/transactions'
import { AppHeader } from '@/components/app-header'

export default async function TransactionDetailPage({ params }: { params: Promise<{ txnId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const { txnId } = await params
  const tx = await getTransactionById(txnId)
  if (!tx) notFound()

  const isParty = tx.senderId === session.user.id || tx.receiverId === session.user.id
  if (!isParty) redirect('/activity')

  const isSender = tx.senderId === session.user.id
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  const STATUS_BADGE: Record<string, { bg: string; color: string; label: string }> = {
    CREATED: { bg: '#E8F0FF', color: '#1A4DBF', label: 'Created' },
    PENDING: { bg: 'var(--ck-amber-lt)', color: '#92400E', label: 'Pending' },
    PROCESSING: { bg: '#E8F0FF', color: '#1A4DBF', label: 'Processing' },
    COMPLETED: { bg: 'var(--ck-green-lt)', color: 'var(--ck-green-dk)', label: 'Completed' },
    FAILED: { bg: 'var(--ck-red-lt)', color: 'var(--ck-red)', label: 'Failed' },
    REVERSED: { bg: 'var(--ck-purple-lt)', color: 'var(--ck-purple)', label: 'Reversed' },
    CANCELLED: { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' },
    EXPIRED: { bg: '#F1F5F9', color: '#64748B', label: 'Expired' },
  }

  const badge = STATUS_BADGE[tx.status] ?? STATUS_BADGE.CREATED
  const otherParty = isSender ? tx.receiver : tx.sender
  const otherName = otherParty?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown'

  return (
    <div>
      <AppHeader title="Transaction" showBack />
      <div style={{ padding: '24px 16px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <p style={{ fontSize: '2.5rem', fontWeight: 700, margin: '0 0 8px', color: isSender ? '#1a1a2e' : 'var(--ck-green-dk)' }}>
            {isSender ? '-' : '+'}{fmt(Number(tx.amount) / 100)}
          </p>
          <span style={{ fontSize: '12px', fontWeight: 700, padding: '4px 12px', borderRadius: '99px', backgroundColor: badge.bg, color: badge.color }}>
            {badge.label}
          </span>
        </div>

        <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Row label={isSender ? 'To' : 'From'} value={otherName} />
          {tx.note && <Row label="Note" value={tx.note} />}
          <Row label="Date" value={new Date(tx.initiatedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} />
          {tx.settledAt && <Row label="Settled" value={new Date(tx.settledAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} />}
          {tx.failureReason && <Row label="Reason" value={tx.failureReason} />}
          <Row label="Transaction ID" value={tx.id} mono />
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
      <span style={{ color: 'var(--ck-muted)', fontSize: '0.875rem' }}>{label}</span>
      <span style={{ fontWeight: 600, fontSize: mono ? '0.75rem' : '0.875rem', fontFamily: mono ? 'monospace' : undefined, textAlign: 'right', maxWidth: '60%', wordBreak: 'break-all' }}>{value}</span>
    </div>
  )
}
