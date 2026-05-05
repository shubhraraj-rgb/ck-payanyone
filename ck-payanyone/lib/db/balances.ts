import { prisma } from '@/lib/prisma'

export async function getBalance(userId: string) {
  return prisma.balance.findUnique({ where: { userId } })
}

export async function incrementBalance(
  userId: string,
  field: 'ckBalance' | 'ckMoneyBalance' | 'ckInvestFiatBalance',
  amount: number
) {
  return prisma.balance.update({
    where: { userId },
    data: { [field]: { increment: amount } },
  })
}

export async function decrementBalance(
  userId: string,
  field: 'ckBalance' | 'ckMoneyBalance' | 'ckInvestFiatBalance',
  amount: number
) {
  return prisma.balance.update({
    where: { userId },
    data: { [field]: { decrement: amount } },
  })
}

export async function getWeeklySentAmount(userId: string): Promise<number> {
  const balance = await prisma.balance.findUnique({
    where: { userId },
    select: { weeklySent: true, weeklyResetAt: true },
  })
  if (!balance) return 0

  const now = new Date()
  const daysSinceReset = (now.getTime() - balance.weeklyResetAt.getTime()) / (1000 * 60 * 60 * 24)

  if (daysSinceReset >= 7) {
    await prisma.balance.update({
      where: { userId },
      data: { weeklySent: 0, weeklyResetAt: now },
    })
    return 0
  }
  return Number(balance.weeklySent)
}
