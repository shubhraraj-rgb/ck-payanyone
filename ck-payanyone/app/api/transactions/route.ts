import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { sendPayloadSchema } from '@/lib/schemas'
import { getTransactionByIdempotencyKey, findRecentDuplicate } from '@/lib/db/transactions'
import { getWeeklySentAmount } from '@/lib/db/balances'
import { prisma } from '@/lib/prisma'
import { PaymentSimulator } from '@/lib/payment-simulator'
import { consumeAchOverride, ACH_R_CODE_MESSAGES } from '@/lib/ach-overrides'
import { randomUUID, randomBytes } from 'crypto'
import { sendInviteSms } from '@/lib/sms'

const WEEKLY_LIMIT_UNVERIFIED = 29999   // $299.99 in cents
const WEEKLY_LIMIT_VERIFIED   = 499900  // $4,999.00 in cents

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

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

  if (receiverId === userId) {
    return NextResponse.json(
      { code: 'SELF_SEND', message: 'You cannot send money to yourself.' },
      { status: 400 }
    )
  }

  // Sender checks: restricted + weekly limit
  const sender = await prisma.user.findUnique({ where: { id: userId }, select: { kycTier: true, isRestricted: true, reKycRequiredAt: true } })
  if (sender?.isRestricted) {
    return NextResponse.json(
      { code: 'ACCOUNT_RESTRICTED', message: 'Your account is restricted. Contact support.', supportUrl: '/support' },
      { status: 403 }
    )
  }

  // UC-51: re-KYC grace period
  if (sender?.reKycRequiredAt) {
    const deadline = new Date(sender.reKycRequiredAt)
    const now = new Date()
    if (now > deadline) {
      return NextResponse.json(
        {
          code: 'REKYC_REQUIRED',
          message: 'Your identity verification has expired. Please re-verify to continue sending money.',
          redirectTo: '/rekyc',
        },
        { status: 403 },
      )
    }
  }

  const weeklyLimit = sender?.kycTier === 'VERIFIED' ? WEEKLY_LIMIT_VERIFIED : WEEKLY_LIMIT_UNVERIFIED
  const weeklySentCents = await getWeeklySentAmount(userId) * 100  // getWeeklySentAmount returns dollars, convert to cents
  if (weeklySentCents + amountCents > weeklyLimit) {
    // Fetch weeklyResetAt from balance to compute reset day
    const balanceRecord = await prisma.balance.findUnique({ where: { userId }, select: { weeklyResetAt: true } })
    const resetDate = balanceRecord?.weeklyResetAt
      ? new Date(balanceRecord.weeklyResetAt.getTime() + 7 * 24 * 60 * 60 * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const resetDay = WEEKDAY_NAMES[resetDate.getDay()]
    return NextResponse.json(
      { code: 'WEEKLY_LIMIT_REACHED', message: "You've reached your weekly send limit.", resetDay },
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
      return NextResponse.json(
        { code: 'INSUFFICIENT_BALANCE', message: 'Not enough balance.', fundingOptions: ['ADD_MONEY', 'LINK_BANK'] },
        { status: 402 }
      )
    }
  } else if (fundingSource === 'CK_MONEY') {
    const bal = await prisma.balance.findUnique({ where: { userId }, select: { ckMoneyBalance: true } })
    if (Number(bal?.ckMoneyBalance ?? 0) < amountCents / 100) {
      return NextResponse.json(
        { code: 'INSUFFICIENT_BALANCE', message: 'Not enough balance.', fundingOptions: ['ADD_MONEY', 'LINK_BANK'] },
        { status: 402 }
      )
    }
  }

  // ACH R-code injection check (UC-53)
  if (fundingSource === 'BANK') {
    const rCode = consumeAchOverride(userId)
    if (rCode) {
      const message = ACH_R_CODE_MESSAGES[rCode] ?? `ACH return code ${rCode}.`
      return NextResponse.json(
        { code: 'ACH_RETURN', rCode, message },
        { status: 422 }
      )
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
        amount: amountDollars,
        note: note ?? null,
        status: initialStatus as any,
        type: isInvite ? 'INVITE' : 'SEND',
        initiatedAt: new Date(),
        ...(isInvite ? {
          expiresAt: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
          inviteToken: randomBytes(32).toString('hex'),
        } : {}),
      },
      include: {
        sender: { select: { displayName: true, handle: true, email: true } },
        receiver: { select: { displayName: true, handle: true, email: true } },
      },
    })
  })

  // Fire SMS invite for phone-based off-network sends (non-blocking)
  if (isInvite && invitePhone && transaction.inviteToken) {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
    const claimLink = `${appUrl}/invite?token=${transaction.inviteToken}`
    const senderName = transaction.sender?.displayName ?? transaction.sender?.handle ?? 'Someone'
    sendInviteSms({
      toPhone: invitePhone,
      senderName,
      amountDollars: amountDollars,
      claimLink,
      note: note ?? null,
    }).catch(err => console.error('[SMS] Failed to send invite SMS:', err))
  }

  // Fire background simulator (non-blocking) — only for direct sends with internal balance
  if (!isInvite && (fundingSource === 'CK_BALANCE' || fundingSource === 'CK_MONEY')) {
    PaymentSimulator.dispatch(txnId, fundingSource as any).catch(console.error)
  } else if (!isInvite && fundingSource === 'DEBIT_CARD') {
    PaymentSimulator.dispatch(txnId, 'DEBIT_CARD').catch(console.error)
  } else if (!isInvite && fundingSource === 'BANK') {
    PaymentSimulator.dispatch(txnId, 'BANK').catch(console.error)
  }

  const reKycWarning = sender?.reKycRequiredAt && new Date(sender.reKycRequiredAt) > new Date()
  return NextResponse.json(
    { transaction, ...(reKycWarning ? { reKycWarning: true } : {}) },
    { status: 201 },
  )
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
