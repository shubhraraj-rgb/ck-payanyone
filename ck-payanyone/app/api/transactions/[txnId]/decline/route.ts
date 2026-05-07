import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { getTransactionById } from '@/lib/db/transactions'
import { createNotification } from '@/lib/db/notifications'
import { prisma } from '@/lib/prisma'

export async function POST(_req: Request, { params }: { params: Promise<{ txnId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { txnId } = await params
  const tx = await getTransactionById(txnId)

  if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (tx.receiverId !== session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (tx.status !== 'PENDING') return NextResponse.json({ error: 'Transaction is not pending' }, { status: 400 })

  const amountDollars = Number(tx.amount)

  // PENDING transactions come from BANK funding — no sender balance was deducted upfront,
  // so no refund needed. Just cancel the transaction.
  const updated = await prisma.transaction.update({
    where: { id: txnId },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  })

  // Notify sender
  if (tx.senderId) {
    const receiverName = tx.receiver?.displayName ?? 'Someone'
    const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amountDollars)
    await createNotification({
      userId: tx.senderId,
      type: 'PAYMENT_FAILED',
      title: 'Payment declined',
      body: `${receiverName} declined your ${amount} payment${tx.note ? ` for "${tx.note}"` : ''}.`,
      relatedTxnId: tx.id,
    })
  }

  return NextResponse.json({ transaction: updated })
}
