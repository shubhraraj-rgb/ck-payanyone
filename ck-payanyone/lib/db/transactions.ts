import { prisma } from '@/lib/prisma'
import { Prisma, TransactionStatus } from '@prisma/client'

export interface GetUserTransactionsOptions {
  direction?: 'sent' | 'received'
  status?: TransactionStatus
  cursor?: string
  limit?: number
}

const TX_INCLUDE = {
  sender: { select: { displayName: true, handle: true, email: true } },
  receiver: { select: { displayName: true, handle: true, email: true } },
} as const

export async function getTransactionById(txnId: string) {
  return prisma.transaction.findUnique({
    where: { id: txnId },
    include: TX_INCLUDE,
  })
}

export async function getTransactionByIdempotencyKey(key: string) {
  return prisma.transaction.findFirst({
    where: { idempotencyKey: key },
    include: TX_INCLUDE,
  })
}

export async function getRecentTransactions(userId: string, limit: number) {
  return prisma.transaction.findMany({
    where: { OR: [{ senderId: userId }, { receiverId: userId }] },
    include: TX_INCLUDE,
    orderBy: { initiatedAt: 'desc' },
    take: limit,
  })
}

export async function getUserTransactions(userId: string, opts: GetUserTransactionsOptions) {
  const { direction, status, cursor, limit = 30 } = opts

  let where: Prisma.TransactionWhereInput

  if (direction === 'sent') {
    where = { senderId: userId }
  } else if (direction === 'received') {
    where = { receiverId: userId }
  } else {
    where = { OR: [{ senderId: userId }, { receiverId: userId }] }
  }

  if (status) where = { ...where, status }

  return prisma.transaction.findMany({
    where,
    include: TX_INCLUDE,
    orderBy: { initiatedAt: 'desc' },
    take: limit,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
  })
}

export async function searchTransactions(userId: string, query: string) {
  return prisma.transaction.findMany({
    where: {
      AND: [
        { OR: [{ senderId: userId }, { receiverId: userId }] },
        {
          OR: [
            { note: { contains: query, mode: 'insensitive' } },
            { sender: { displayName: { contains: query, mode: 'insensitive' } } },
            { receiver: { displayName: { contains: query, mode: 'insensitive' } } },
            { inviteEmail: { contains: query, mode: 'insensitive' } },
            { invitePhone: { contains: query, mode: 'insensitive' } },
          ],
        },
      ],
    },
    include: TX_INCLUDE,
    orderBy: { initiatedAt: 'desc' },
    take: 50,
  })
}

export async function findRecentDuplicate(senderId: string, receiverId: string, amountCents: number, windowMs = 10 * 60 * 1000) {
  const since = new Date(Date.now() - windowMs)
  return prisma.transaction.findFirst({
    where: {
      senderId,
      receiverId,
      amount: amountCents,
      status: 'COMPLETED',
      settledAt: { gte: since },
    },
  })
}

export interface CreateTransactionInput {
  id: string
  idempotencyKey: string
  senderId: string
  receiverId?: string
  inviteEmail?: string
  invitePhone?: string
  amount: number
  fundingSource?: string
  note?: string
  initialStatus: TransactionStatus
  type?: 'SEND' | 'INVITE'
}

export async function createTransaction(input: CreateTransactionInput) {
  return prisma.transaction.create({
    data: {
      id: input.id,
      idempotencyKey: input.idempotencyKey,
      senderId: input.senderId,
      receiverId: input.receiverId,
      inviteEmail: input.inviteEmail,
      invitePhone: input.invitePhone,
      amount: input.amount,
      note: input.note ?? null,
      status: input.initialStatus,
      type: input.type ?? 'SEND',
      initiatedAt: new Date(),
    },
    include: TX_INCLUDE,
  })
}

/**
 * Returns transactions that require the user's active attention:
 * - Received PENDING payments (user must accept or decline)
 * - Sent PENDING/CREATED payments (user sent, waiting on receiver)
 */
export async function getPendingActions(userId: string) {
  const [toAccept, waitingOn] = await Promise.all([
    // Payments sent TO me that are pending my acceptance
    prisma.transaction.findMany({
      where: { receiverId: userId, status: 'PENDING' },
      include: TX_INCLUDE,
      orderBy: { initiatedAt: 'desc' },
    }),
    // Payments I sent that are still pending/created
    prisma.transaction.findMany({
      where: { senderId: userId, status: { in: ['PENDING', 'CREATED'] } },
      include: TX_INCLUDE,
      orderBy: { initiatedAt: 'desc' },
    }),
  ])
  return { toAccept, waitingOn }
}

export async function cancelTransaction(txnId: string, senderId: string) {
  // Fetch the transaction first to know if we need to refund
  const tx = await prisma.transaction.findFirst({
    where: { id: txnId, senderId, status: { in: ['CREATED', 'PENDING'] } },
  })
  if (!tx) throw Object.assign(new Error('Transaction cannot be cancelled'), { code: 'P2025' })

  const amountDollars = Number(tx.amount)

  return prisma.$transaction(async (db) => {
    // Refund sender balance for funding sources that were deducted upfront
    // INVITE type: ckBalance was deducted
    // SEND type with CK_BALANCE/CK_MONEY: balance was deducted
    // SEND type with BANK: nothing was deducted (ACH hasn't pulled yet)
    const needsRefund = tx.type === 'INVITE' ||
      (tx.type === 'SEND' && tx.fundingSource === null) // null fundingSource = CK_BALANCE path in send route

    if (needsRefund) {
      // For INVITE: always refund ckBalance
      // For SEND with no fundingSource stored: refund ckBalance (conservative)
      await db.balance.update({
        where: { userId: senderId },
        data: { ckBalance: { increment: amountDollars } },
      }).catch(() => {}) // best-effort — don't fail the cancel
    }

    return db.transaction.update({
      where: { id: txnId },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    })
  })
}

export async function updateTransactionStatus(
  txnId: string,
  status: TransactionStatus,
  extra?: Partial<{ settledAt: Date; failureReason: string; achReturnCode: string }>
) {
  return prisma.transaction.update({
    where: { id: txnId },
    data: { status, ...extra },
  })
}
