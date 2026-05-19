// lib/db/admin.ts
import { prisma } from '@/lib/prisma'
import { TransactionStatus } from '@prisma/client'

export async function getAllUsers(search?: string) {
  return prisma.user.findMany({
    where: search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { handle: { contains: search, mode: 'insensitive' } },
            { displayName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined,
    include: {
      balance: { select: { ckBalance: true, weeklySent: true } },
      _count: { select: { sentTransactions: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
}

export async function updateUserAdmin(
  userId: string,
  data: {
    kycTier?: 'UNVERIFIED' | 'VERIFIED'
    isRestricted?: boolean
    reKycRequiredAt?: Date | null
  },
) {
  return prisma.user.update({ where: { id: userId }, data })
}

export async function resetWeeklyLimit(userId: string): Promise<void> {
  await prisma.balance.update({
    where: { userId },
    data: { weeklySent: 0, weeklyResetAt: new Date() },
  })
}

export async function getAllTransactions() {
  return prisma.transaction.findMany({
    include: {
      sender: { select: { handle: true, email: true, displayName: true } },
      receiver: { select: { handle: true, email: true, displayName: true } },
    },
    orderBy: { initiatedAt: 'desc' },
    take: 500,
  })
}

export async function forceTransactionState(txnId: string, status: string): Promise<void> {
  await prisma.transaction.update({
    where: { id: txnId },
    data: { status: status as TransactionStatus },
  })
}

export async function advanceClockForUser(userId: string, shiftDays: number): Promise<void> {
  const balance = await prisma.balance.findUnique({
    where: { userId },
    select: { weeklyResetAt: true },
  })
  if (!balance) throw new Error('Balance not found for user')

  const shiftMs = shiftDays * 24 * 60 * 60 * 1000
  await prisma.balance.update({
    where: { userId },
    data: {
      weeklyResetAt: new Date(balance.weeklyResetAt.getTime() - shiftMs),
    },
  })

  // Shift invite expiresAt backward so they expire sooner (useful for testing)
  await prisma.$executeRaw`
    UPDATE "Transaction"
    SET "expiresAt" = "expiresAt" - (${shiftDays} * INTERVAL '1 day')
    WHERE "senderId" = ${userId}
      AND type = 'INVITE'
      AND status = 'PENDING'
      AND "expiresAt" IS NOT NULL
  `
}

export async function getPendingInvites() {
  return prisma.transaction.findMany({
    where: { type: 'INVITE', status: 'PENDING' },
    include: {
      sender: { select: { handle: true, email: true, displayName: true } },
    },
    orderBy: { initiatedAt: 'desc' },
  })
}
