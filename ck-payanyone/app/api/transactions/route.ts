import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { sendPayloadSchema } from '@/lib/schemas'
import { getTransactionByIdempotencyKey, findRecentDuplicate } from '@/lib/db/transactions'
import { getWeeklySentAmount } from '@/lib/db/balances'
import { prisma } from '@/lib/prisma'
import { PaymentSimulator } from '@/lib/payment-simulator'
import { randomUUID } from 'crypto'

const WEEKLY_LIMIT_UNVERIFIED = 29999   // $299.99 in cents
const WEEKLY_LIMIT_VERIFIED   = 499900  // $4,999.00 in cents

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id

  let body: unknown
  try { body = await req.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = sendPayloadSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  const { idempotencyKey, recipientType, recipientValue, amountCents, fundingSource, note } = parsed.data

  // Idempotency check
  const existing = await getTransactionByIdempotencyKey(idempotencyKey)
  if (existing) return NextResponse.json({ transaction: existing, idempotent: true })

  // Resolve recipient
  let receiverId: string | undefined
  let inviteEmail: string | undefined
  let invitePhone: string | undefined

  if (recipientType === 'HANDLE') {
    const handle = recipientValue.replace(/^@/, '').toLowerCase()
    const receiver = await prisma.user.findUnique({ where: { handle }, select: { id: true } })
    if (!receiver) return NextResponse.json({ error: `No user found with handle @${handle}` }, { status: 404 })
    receiverId = receiver.id
  } else if (recipientType === 'EMAIL') {
    const receiver = await prisma.user.findUnique({ where: { email: recipientValue.toLowerCase() }, select: { id: true } })
    if (receiver) { receiverId = receiver.id } else { inviteEmail = recipientValue.toLowerCase() }
  } else {
    // PHONE
    const digits = recipientValue.replace(/\D/g, '')
    const e164 = digits.startsWith('1') ? `+${digits}` : `+1${digits}`
    invitePhone = e164
  }

  if (receiverId === userId) return NextResponse.json({ error: 'Cannot send to yourself' }, { status: 400 })

  // Weekly limit check
  const sender = await prisma.user.findUnique({ where: { id: userId }, select: { kycTier: true, isRestricted: true } })
  if (sender?.isRestricted) return NextResponse.json({ error: 'Account is restricted' }, { status: 403 })

  const weeklyLimit = sender?.kycTier === 'VERIFIED' ? WEEKLY_LIMIT_VERIFIED : WEEKLY_LIMIT_UNVERIFIED
  const weeklySentCents = (await getWeeklySentAmount(userId)) * 100
  if (weeklySentCents + amountCents > weeklyLimit) {
    const remaining = Math.max(0, weeklyLimit - weeklySentCents)
    return NextResponse.json(
      { error: `Weekly limit exceeded. Remaining: $${(remaining / 100).toFixed(2)}` },
      { status: 422 }
    )
  }

  // Duplicate warning
  if (receiverId) {
    const duplicate = await findRecentDuplicate(userId, receiverId, amountCents)
    if (duplicate) return NextResponse.json({ duplicate: true, priorTransactionId: duplicate.id }, { status: 200 })
  }

  // Balance check for internal funding sources
  if (fundingSource === 'CK_BALANCE') {
    const bal = await prisma.balance.findUnique({ where: { userId }, select: { ckBalance: true } })
    if (Number(bal?.ckBalance ?? 0) < amountCents / 100) {
      return NextResponse.json({ error: 'Insufficient CK Balance' }, { status: 422 })
    }
  } else if (fundingSource === 'CK_MONEY') {
    const bal = await prisma.balance.findUnique({ where: { userId }, select: { ckMoneyBalance: true } })
    if (Number(bal?.ckMoneyBalance ?? 0) < amountCents / 100) {
      return NextResponse.json({ error: 'Insufficient CK Money balance' }, { status: 422 })
    }
  }

  const initialStatus = (fundingSource === 'BANK' || fundingSource === 'CK_MONEY') ? 'PENDING' : 'CREATED'
  const txnId = randomUUID()
  const amountDollars = amountCents / 100
  const isInvite = !receiverId

  // Create transaction + deduct balance atomically
  const transaction = await prisma.$transaction(async (tx) => {
    if (fundingSource === 'CK_BALANCE') {
      await tx.balance.update({ where: { userId }, data: { ckBalance: { decrement: amountDollars } } })
    } else if (fundingSource === 'CK_MONEY') {
      await tx.balance.update({ where: { userId }, data: { ckMoneyBalance: { decrement: amountDollars } } })
    }
    await tx.balance.update({ where: { userId }, data: { weeklySent: { increment: amountDollars } } })

    return tx.transaction.create({
      data: {
        id: txnId,
        idempotencyKey,
        senderId: userId,
        receiverId,
        inviteEmail,
        invitePhone,
        amount: amountCents,
        note: note ?? null,
        status: initialStatus as any,
        type: isInvite ? 'INVITE' : 'SEND',
        initiatedAt: new Date(),
        ...(isInvite ? { expiresAt: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000) } : {}),
      },
      include: {
        sender: { select: { displayName: true, handle: true, email: true } },
        receiver: { select: { displayName: true, handle: true, email: true } },
      },
    })
  })

  // Fire background simulator (non-blocking) — only for direct sends with internal balance
  if (!isInvite && (fundingSource === 'CK_BALANCE' || fundingSource === 'CK_MONEY')) {
    PaymentSimulator.dispatch(txnId, fundingSource as any).catch(console.error)
  } else if (!isInvite && fundingSource === 'DEBIT_CARD') {
    PaymentSimulator.dispatch(txnId, 'DEBIT_CARD').catch(console.error)
  } else if (!isInvite && fundingSource === 'BANK') {
    PaymentSimulator.dispatch(txnId, 'BANK').catch(console.error)
  }

  return NextResponse.json({ transaction }, { status: 201 })
}

export async function GET(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const direction = searchParams.get('direction') as 'sent' | 'received' | null
  const status = searchParams.get('status')
  const q = searchParams.get('q')

  const { getUserTransactions, searchTransactions } = await import('@/lib/db/transactions')

  let transactions
  if (q) {
    transactions = await searchTransactions(session.user.id, q)
  } else {
    transactions = await getUserTransactions(session.user.id, {
      direction: direction ?? undefined,
      status: status as any ?? undefined,
    })
  }

  return NextResponse.json({ transactions })
}
