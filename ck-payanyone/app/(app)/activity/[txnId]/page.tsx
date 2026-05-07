import { auth } from '@/lib/auth'
import { redirect, notFound } from 'next/navigation'
import { getTransactionById } from '@/lib/db/transactions'
import { getUserById } from '@/lib/db/users'
import { AppHeader } from '@/components/app-header'
import { RemindButton } from '@/components/remind-button'
import { AcceptDeclineButtons } from '@/components/accept-decline-buttons'
import { InviteLinkShare } from '@/components/invite-link-share'

export default async function TransactionDetailPage({ params }: { params: Promise<{ txnId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const { txnId } = await params
  const [tx, user] = await Promise.all([
    getTransactionById(txnId),
    getUserById(session.user.id),
  ])
  if (!tx) notFound()

  const isParty = tx.senderId === session.user.id || tx.receiverId === session.user.id
  if (!isParty) redirect('/activity')

  const isSender = tx.senderId === session.user.id
  const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

  const STATUS_BADGE: Record<string, { bg: string; color: string; label: string }> = {
    CREATED:    { bg: '#E8F5EE', color: '#1A7B3B', label: 'Created' },
    PENDING:    { bg: '#FEF3C7', color: '#92400E', label: 'Pending' },
    PROCESSING: { bg: '#E8F5EE', color: '#1A7B3B', label: 'Processing' },
    COMPLETED:  { bg: '#E8F5EE', color: '#155C2C', label: 'Completed' },
    FAILED:     { bg: '#FEE2E2', color: '#B91C1C', label: 'Failed' },
    REVERSED:   { bg: '#EDE9FE', color: '#6436AF', label: 'Reversed' },
    CANCELLED:  { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' },
    EXPIRED:    { bg: '#F1F5F9', color: '#64748B', label: 'Expired' },
  }

  const badge = STATUS_BADGE[tx.status] ?? STATUS_BADGE.CREATED
  const otherParty = isSender ? tx.receiver : tx.sender
  const otherName = otherParty?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown'

  // Show remind button if: sender, status is PENDING or CREATED, and there's a receiver
  const canRemind = isSender && (tx.status === 'PENDING' || tx.status === 'CREATED') && !!tx.receiverId

  // Invite link for the sender to share (INVITE type, still pending)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  const inviteClaimLink = isSender && tx.type === 'INVITE' && tx.status === 'PENDING' && tx.inviteToken
    ? `${appUrl}/invite?token=${tx.inviteToken}`
    : null
  // Show accept/decline if: receiver, status is PENDING
  const canAcceptDecline = !isSender && tx.status === 'PENDING' && !!tx.senderId

  return (
    <div>
      <AppHeader title="Transaction" showBack />
      <div style={{ padding: '24px 16px' }}>
        {/* Amount + status */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <p style={{ fontSize: '2.8rem', fontWeight: 700, margin: '0 0 10px', color: isSender ? '#1A1A1A' : '#1A7B3B' }}>
            {isSender ? '-' : '+'}{fmt(Number(tx.amount))}
          </p>
          <span style={{ fontSize: '12px', fontWeight: 700, padding: '5px 14px', borderRadius: '99px', backgroundColor: badge.bg, color: badge.color }}>
            {badge.label}
          </span>
        </div>

        {/* Detail rows */}
        <div style={{ backgroundColor: '#F8FAFC', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
          <Row label={isSender ? 'To' : 'From'} value={otherName} />
          {tx.note && <Row label="Note" value={tx.note} />}
          <Row label="Date" value={new Date(tx.initiatedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })} />
          {tx.settledAt && <Row label="Settled" value={new Date(tx.settledAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} />}
          {tx.failureReason && <Row label="Reason" value={tx.failureReason} />}
          <Row label="Transaction ID" value={tx.id} mono />
        </div>

        {/* Invite link share for off-network sends */}
        {inviteClaimLink && (
          <InviteLinkShare
            claimLink={inviteClaimLink}
            recipientEmail={tx.inviteEmail}
          />
        )}

        {/* Remind button for pending sent transactions */}
        {canRemind && (
          <RemindButton
            txnId={tx.id}
            receiverName={otherName}
            amount={fmt(Number(tx.amount))}
          />
        )}

        {/* Accept / Decline for pending received payments */}
        {canAcceptDecline && (
          <AcceptDeclineButtons
            txnId={tx.id}
            senderName={otherName}
            amount={fmt(Number(tx.amount))}
            ckMoneyEnrolled={user?.ckMoneyEnrolled ?? false}
          />
        )}
      </div>
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
      <span style={{ color: '#6B6C72', fontSize: '0.875rem' }}>{label}</span>
      <span style={{ fontWeight: 600, fontSize: mono ? '0.75rem' : '0.875rem', fontFamily: mono ? 'monospace' : undefined, textAlign: 'right', maxWidth: '60%', wordBreak: 'break-all' }}>{value}</span>
    </div>
  )
}
