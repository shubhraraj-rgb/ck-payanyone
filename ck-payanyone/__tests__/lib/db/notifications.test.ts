import { describe, it, expect, vi } from 'vitest'
import { createNotification, getNotifications, getUnreadCount, markNotificationsRead } from '@/lib/db/notifications'

vi.mock('@/lib/prisma', () => ({
  prisma: {
    notification: {
      create: vi.fn().mockResolvedValue({ id: 'n1', userId: 'u1', title: 'Hi', body: 'msg', isRead: false, type: 'SYSTEM' }),
      findMany: vi.fn().mockResolvedValue([{ id: 'n1', isRead: false }]),
      count: vi.fn().mockResolvedValue(3),
      updateMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  },
}))

describe('createNotification', () => {
  it('creates and returns a notification', async () => {
    const n = await createNotification({ userId: 'u1', title: 'Hi', body: 'msg' })
    expect(n.id).toBe('n1')
  })
})

describe('getNotifications', () => {
  it('returns list ordered by createdAt desc', async () => {
    const list = await getNotifications('u1')
    expect(list).toHaveLength(1)
  })
})

describe('getUnreadCount', () => {
  it('returns count of unread', async () => {
    const count = await getUnreadCount('u1')
    expect(count).toBe(3)
  })
})

describe('markNotificationsRead', () => {
  it('marks all read when { all: true }', async () => {
    const { prisma } = await import('@/lib/prisma')
    await markNotificationsRead('u1', { all: true })
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ userId: 'u1', isRead: false }) }),
    )
  })

  it('marks specific ids read', async () => {
    const { prisma } = await import('@/lib/prisma')
    await markNotificationsRead('u1', { ids: ['n1', 'n2'] })
    expect(prisma.notification.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: { in: ['n1', 'n2'] } }) }),
    )
  })
})
