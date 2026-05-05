import { describe, it, expect, vi } from 'vitest'
import { GET, PATCH } from '@/app/api/admin/users/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/db/admin', () => ({
  getAllUsers: vi.fn().mockResolvedValue([
    {
      id: 'u1',
      email: 'alice@test.com',
      handle: 'alice',
      displayName: 'Alice',
      kycTier: 'VERIFIED',
      isRestricted: false,
      balance: { ckBalance: 100.00, weeklySent: 0 },
      _count: { sentTransactions: 3 },
    },
  ]),
  updateUserAdmin: vi.fn().mockResolvedValue({ id: 'u1', kycTier: 'UNVERIFIED' }),
  resetWeeklyLimit: vi.fn().mockResolvedValue(undefined),
}))

describe('GET /api/admin/users', () => {
  it('returns user list', async () => {
    const req = new NextRequest('http://localhost/api/admin/users')
    const res = await GET(req)
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.users).toHaveLength(1)
    expect(json.users[0].handle).toBe('alice')
  })

  it('passes search query to getAllUsers', async () => {
    const { getAllUsers } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users?search=alice')
    await GET(req)
    expect(getAllUsers).toHaveBeenCalledWith('alice')
  })
})

describe('PATCH /api/admin/users', () => {
  it('updates kycTier', async () => {
    const { updateUserAdmin } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', kycTier: 'UNVERIFIED' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(updateUserAdmin).toHaveBeenCalledWith('u1', expect.objectContaining({ kycTier: 'UNVERIFIED' }))
  })

  it('resets weekly limit', async () => {
    const { resetWeeklyLimit } = await import('@/lib/db/admin')
    const req = new NextRequest('http://localhost/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', action: 'RESET_WEEKLY_LIMIT' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(resetWeeklyLimit).toHaveBeenCalledWith('u1')
  })
})
