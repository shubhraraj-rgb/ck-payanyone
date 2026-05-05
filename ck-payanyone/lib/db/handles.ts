import { prisma } from '@/lib/prisma'

export async function checkHandleAvailability(handle: string): Promise<boolean> {
  const existing = await prisma.user.findUnique({ where: { handle } })
  return !existing
}

export async function setUserHandle(userId: string, handle: string) {
  const available = await checkHandleAvailability(handle)
  if (!available) throw new Error('Handle already taken')

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { handleChangedAt: true } })
  if (user?.handleChangedAt) {
    const daysSinceChange = (Date.now() - user.handleChangedAt.getTime()) / (1000 * 60 * 60 * 24)
    if (daysSinceChange < 30) throw new Error('Handle can only be changed once every 30 days')
  }

  return prisma.user.update({
    where: { id: userId },
    data: { handle, handleChangedAt: new Date() },
  })
}
