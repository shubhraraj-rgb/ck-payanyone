import { prisma } from '@/lib/prisma'
import { randomBytes, randomUUID } from 'crypto'

const INVITE_EXPIRY_DAYS = 21

interface CreateInviteArgs {
  senderId: string
  phone?: string
  email?: string
  amount: number
  note?: string
}

export async function createInvite({ senderId, phone, email, amount, note }: CreateInviteArgs) {
  if (!phone && !email) throw new Error('Phone or email is required')

  const inviteToken = randomBytes(32).toString('hex')

  return prisma.$transaction(async (tx) => {
    const balance = await tx.balance.findUnique({ where: { userId: senderId } })
    if (!balance) throw new Error('Balance not found')
    if (Number(balance.ckBalance) < amount) throw new Error('Insufficient balance')

    await tx.balance.update({
      where: { userId: senderId },
      data: { ckBalance: { decrement: amount } },
    })

    const txn = await tx.transaction.create({
      data: {
        idempotencyKey: randomUUID(),
        senderId,
        receiverId:  null,
        amount,
        note,
        type:        'INVITE',
        status:      'PENDING',
        invitePhone: phone ?? null,
        inviteEmail: email ?? null,
        inviteToken,
      },
    })

    const claimUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/claim?token=${inviteToken}`
    console.log('[INVITE DEV] Claim link:', claimUrl)

    return txn
  })
}

export async function getPendingInviteByToken(token: string) {
  return prisma.transaction.findFirst({
    where: {
      inviteToken: token,
      status:      'PENDING',
    },
    include: {
      sender: { select: { id: true, displayName: true, handle: true } },
    },
  })
}

export async function claimInvite(token: string, claimantUserId: string) {
  const invite = await getPendingInviteByToken(token)
  if (!invite) throw new Error('Invite not found or already claimed')

  const claimant = await prisma.user.findUnique({
    where: { id: claimantUserId },
    select: { id: true, email: true },
  })
  if (!claimant) throw new Error('User not found')

  const emailMatch = invite.inviteEmail && claimant.email === invite.inviteEmail
  if (!emailMatch && !invite.invitePhone) {
    throw new Error('This invite was not sent to your phone or email')
  }

  return prisma.$transaction(async (tx) => {
    await tx.balance.update({
      where: { userId: claimantUserId },
      data: { ckBalance: { increment: invite.amount } },
    })
    return tx.transaction.update({
      where: { id: invite.id },
      data: {
        receiverId: claimantUserId,
        status:     'COMPLETED',
        claimedAt:  new Date(),
        settledAt:  new Date(),
      },
    })
  })
}

export async function expireInvites(): Promise<number> {
  const cutoff = new Date(Date.now() - INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000)

  const expired = await prisma.transaction.findMany({
    where: {
      type:      'INVITE',
      status:    'PENDING',
      initiatedAt: { lt: cutoff },
    },
    select: { id: true, senderId: true, amount: true },
  })

  if (expired.length === 0) return 0

  await prisma.$transaction([
    ...expired.map(txn =>
      prisma.transaction.update({
        where: { id: txn.id },
        data:  { status: 'EXPIRED' },
      })
    ),
    ...expired.map(txn =>
      prisma.balance.update({
        where: { userId: txn.senderId! },
        data:  { ckBalance: { increment: txn.amount } },
      })
    ),
  ])

  return expired.length
}
