import { prisma } from '@/lib/prisma'

export async function getRecentTransactions(userId: string, limit: number) {
  return prisma.transaction.findMany({
    where: { OR: [{ senderId: userId }, { receiverId: userId }] },
    include: {
      sender: { select: { displayName: true, handle: true } },
      receiver: { select: { displayName: true, handle: true } },
    },
    orderBy: { initiatedAt: 'desc' },
    take: limit,
  })
}
