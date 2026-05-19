import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { getUserById } from '@/lib/db/users'
import { getBalance } from '@/lib/db/balances'
import { getRecentTransactions, getPendingActions } from '@/lib/db/transactions'
import { AppHeader } from '@/components/app-header'
import { BalanceCard } from '@/components/balance-card'
import { ActionRow } from '@/components/action-row'
import { RecentActivityPreview } from '@/components/recent-activity-preview'
import { PendingActionsBanner } from '@/components/pending-actions-banner'
import { InlineBanner } from '@/components/inline-banner'
import { ReKycBanner } from '@/components/rekyc-banner'
import { HomeHandlePrompt } from '@/components/home-handle-prompt'

export default async function HomePage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')

  const [user, balance, recentTxns, pendingActions] = await Promise.all([
    getUserById(session.user.id),
    getBalance(session.user.id),
    getRecentTransactions(session.user.id, 5),
    getPendingActions(session.user.id),
  ])

  if (!user || !balance) redirect('/login')

  const needsHandle = !user.handle
  const needsKyc = user.kycTier === 'UNVERIFIED'

  const txPreviews = recentTxns.map(tx => ({
    id: tx.id,
    otherPartyName: tx.senderId === user.id
      ? (tx.receiver?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown')
      : (tx.sender?.displayName ?? 'Unknown'),
    amount: Number(tx.amount),
    note: tx.note,
    status: tx.status as 'CREATED' | 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVERSED' | 'CANCELLED' | 'EXPIRED',
    direction: (tx.senderId === user.id ? 'sent' : 'received') as 'sent' | 'received',
    initiatedAt: tx.initiatedAt.toISOString(),
  }))

  return (
    <div>
      <AppHeader
        title="CK Pay Anyone"
        rightAction={
          <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>
            {user.handle ? `@${user.handle}` : ''}
          </span>
        }
      />

      {needsKyc && (
        <InlineBanner
          type="warning"
          message="Verify your identity to send up to $4,999/week"
        />
      )}

      {user.reKycRequiredAt && (
        <ReKycBanner deadlineDate={user.reKycRequiredAt} />
      )}

      <BalanceCard
        ckBalance={Number(balance.ckBalance)}
        ckMoneyBalance={Number(balance.ckMoneyBalance)}
        ckInvestFiatBalance={Number(balance.ckInvestFiatBalance)}
        ckInvestCryptoValue={Number(balance.ckInvestCryptoValue)}
        ckMoneyEnrolled={user.ckMoneyEnrolled}
        ckInvestEnrolled={user.ckInvestEnrolled}
      />

      <ActionRow />

      <PendingActionsBanner
        toAccept={pendingActions.toAccept.map(tx => ({
          id: tx.id,
          otherPartyName: tx.sender?.displayName ?? 'Unknown',
          amount: Number(tx.amount),
          note: tx.note,
        }))}
        waitingOn={pendingActions.waitingOn.map(tx => ({
          id: tx.id,
          otherPartyName: tx.receiver?.displayName ?? tx.inviteEmail ?? tx.invitePhone ?? 'Unknown',
          amount: Number(tx.amount),
          note: tx.note,
        }))}
      />

      <RecentActivityPreview transactions={txPreviews} />

      {needsHandle && <HomeHandlePrompt />}
    </div>
  )
}
