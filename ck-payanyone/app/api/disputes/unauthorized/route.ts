import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createNotification } from '@/lib/db/notifications'

const schema = z.object({
  transactionId: z.string().min(1),
  reason: z.string().min(10).max(500),
})

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthenticated' }, { status: 401 })

  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })

  const { transactionId, reason } = body.data

  const txn = await prisma.transaction.findUnique({ where: { id: transactionId } })
  if (!txn) return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })

  // Must be recipient or sender to report
  if (txn.receiverId !== session.user.id && txn.senderId !== session.user.id) {
    return NextResponse.json({ error: 'Not authorized to dispute this transaction' }, { status: 403 })
  }

  const dispute = await prisma.dispute.create({
    data: {
      txnId: transactionId,
      reporterId: session.user.id,
      type: 'UNAUTHORIZED',
      reason,
    },
  })

  await createNotification({
    userId: session.user.id,
    title: 'Dispute submitted',
    body: 'We received your unauthorized transaction report. Our team will review it within 1–3 business days.',
    type: 'DISPUTE',
  })

  return NextResponse.json({ disputeId: dispute.id }, { status: 201 })
}
