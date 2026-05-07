import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { getTransactionById } from '@/lib/db/transactions'
import { createNotification } from '@/lib/db/notifications'

export async function POST(_req: Request, { params }: { params: Promise<{ txnId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { txnId } = await params
  const tx = await getTransactionById(txnId)

  if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (tx.senderId !== session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  if (!['PENDING', 'CREATED'].includes(tx.status)) return NextResponse.json({ error: 'Cannot remind on this transaction' }, { status: 400 })
  if (!tx.receiverId) return NextResponse.json({ error: 'No receiver' }, { status: 400 })

  const senderName = tx.sender?.displayName ?? 'Someone'
  const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(tx.amount))

  await createNotification({
    userId: tx.receiverId,
    type: 'PAYMENT_REMINDER',
    title: 'Payment reminder',
    body: `${senderName} is waiting for you to accept a ${amount} payment${tx.note ? ` for "${tx.note}"` : ''}.`,
    relatedTxnId: tx.id,
  })

  return NextResponse.json({ ok: true })
}
