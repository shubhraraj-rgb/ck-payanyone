import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { getTransactionById } from '@/lib/db/transactions'
import { createNotification } from '@/lib/db/notifications'
import { prisma } from '@/lib/prisma'

type Destination = 'CK_BALANCE' | 'CK_MONEY' | 'LINKED_BANK'

export async function POST(req: Request, { params }: { params: Promise<{ txnId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { txnId } = await params
  const tx = await getTransactionById(txnId)

  if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (tx.receiverId !== session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (tx.status !== 'PENDING') return NextResponse.json({ error: 'Transaction is not pending' }, { status: 400 })

  const amountDollars = Number(tx.amount)
  const userId = session.user.id as string

  // Read destination from request body (defaults to CK_BALANCE)
  let destination: Destination = 'CK_BALANCE'
  try {
    const body = await req.json()
    if (body?.destination && ['CK_BALANCE', 'CK_MONEY', 'LINKED_BANK'].includes(body.destination)) {
      destination = body.destination
    }
  } catch { /* no body — use default */ }

  // If LINKED_BANK: verify user has a linked bank account
  if (destination === 'LINKED_BANK') {
    const bankSource = await prisma.fundingSource.findFirst({ where: { userId, type: 'BANK' } })
    if (!bankSource) return NextResponse.json({ error: 'No linked bank account found.' }, { status: 400 })
  }

  // Mark completed + credit the right balance field atomically
  const updated = await prisma.$transaction(async (tx_db) => {
    if (destination === 'CK_BALANCE') {
      await tx_db.balance.upsert({
        where: { userId },
        update: { ckBalance: { increment: amountDollars } },
        create: { userId, ckBalance: amountDollars },
      })
    } else if (destination === 'CK_MONEY') {
      await tx_db.balance.upsert({
        where: { userId },
        update: { ckMoneyBalance: { increment: amountDollars } },
        create: { userId, ckMoneyBalance: amountDollars },
      })
    }
    // LINKED_BANK: funds go to external bank (simulated — no internal balance change)

    return tx_db.transaction.update({
      where: { id: txnId },
      data: {
        status: 'COMPLETED',
        settledAt: new Date(),
        receiveDest: destination === 'CK_BALANCE' ? 'CK_BALANCE'
          : destination === 'CK_MONEY' ? 'CK_MONEY'
          : 'LINKED_BANK',
      },
    })
  })

  // Notify sender
  if (tx.senderId) {
    const receiverName = tx.receiver?.displayName ?? 'Someone'
    const fmtAmount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amountDollars)
    await createNotification({
      userId: tx.senderId,
      type: 'PAYMENT_RECEIVED',
      title: 'Payment accepted',
      body: `${receiverName} accepted your ${fmtAmount} payment${tx.note ? ` for "${tx.note}"` : ''}.`,
      relatedTxnId: tx.id,
    })
  }

  return NextResponse.json({ transaction: updated })
}
