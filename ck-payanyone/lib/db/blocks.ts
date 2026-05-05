import { prisma } from '@/lib/prisma'

export async function blockUser(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) throw new Error('Cannot block yourself')
  return prisma.blockedUser.upsert({
    where: { blockerId_blockedId: { blockerId, blockedId } },
    create: { blockerId, blockedId },
    update: {},
  })
}

export async function unblockUser(blockerId: string, blockedId: string) {
  return prisma.blockedUser.deleteMany({ where: { blockerId, blockedId } })
}

export async function getBlockedUsers(blockerId: string) {
  return prisma.blockedUser.findMany({
    where: { blockerId },
    include: { blocked: { select: { id: true, displayName: true, handle: true } } },
  })
}

export async function isBlocked(blockerId: string, blockedId: string): Promise<boolean> {
  const record = await prisma.blockedUser.findUnique({
    where: { blockerId_blockedId: { blockerId, blockedId } },
  })
  return !!record
}
