import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/db/notifications'

const schema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(5).max(500),
})

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  const { transactionId, reason } = body.data

  const txn = await prisma.transaction.findUnique({ where: { id: transactionId } })
  if (!txn) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  // Only the payer (sender) can request a refund
  if (txn.senderId !== session.user.id) {
    return NextResponse.json({ error: 'Only the sender can request a refund' }, { status: 403 })
  }

  const dispute = await prisma.dispute.create({
    data: {
      txnId: transactionId,
      reporterId: session.user.id,
      type: 'REFUND_REQUEST',
      reason,
    },
  })

  await createNotification({
    userId: session.user.id,
    title: 'Refund request submitted',
    body: 'Your refund request has been sent to the recipient. If they accept, funds will be returned within 1–2 business days.',
    type: 'DISPUTE',
  })

  // Notify recipient of refund request
  if (txn.receiverId) {
    await createNotification({
      userId: txn.receiverId,
      title: 'Refund requested',
      body: 'The sender has requested a refund for a recent payment. Check your activity for details.',
      type: 'DISPUTE',
    })
  }

  return NextResponse.json({ disputeId: dispute.id }, { status: 201 })
}
