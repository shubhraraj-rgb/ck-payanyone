import { prisma } from '@/lib/prisma'

export interface NotificationPayload {
  userId: string
  title: string
  body: string
  type?: string
  relatedTxnId?: string
}

export async function createNotification(payload: NotificationPayload) {
  return prisma.notification.create({
    data: {
      userId: payload.userId,
      title: payload.title,
      body: payload.body,
      type: payload.type ?? 'SYSTEM',
      relatedTxnId: payload.relatedTxnId,
    },
  })
}

export async function getNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}

export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, isRead: false } })
}

export async function markNotificationsRead(
  userId: string,
  opts: { ids: string[] } | { all: true },
): Promise<void> {
  if ('all' in opts) {
    await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } })
  } else {
    await prisma.notification.updateMany({
      where: { userId, id: { in: opts.ids } },
      data: { isRead: true },
    })
  }
}
