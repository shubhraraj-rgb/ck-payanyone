import { describe, it, expect, vi, beforeEach } from 'vitest'
import { GET, PATCH } from '@/app/api/system/status/route'
import { NextRequest } from 'next/server'

vi.mock('@/lib/db/system', () => ({
  getSystemStatus: vi.fn().mockResolvedValue({ maintenance: false, message: '', restoredAt: null }),
  setMaintenanceMode: vi.fn().mockResolvedValue(undefined),
}))

describe('GET /api/system/status', () => {
  it('returns maintenance false by default', async () => {
    const res = await GET()
    const json = await res.json()
    expect(res.status).toBe(200)
    expect(json.maintenance).toBe(false)
  })
})

describe('PATCH /api/system/status', () => {
  it('enables maintenance mode', async () => {
    const { setMaintenanceMode } = await import('@/lib/db/system')
    const req = new NextRequest('http://localhost/api/system/status', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maintenance: true, message: 'Down for upgrades', restoredAt: '3:00 PM PT' }),
    })
    const res = await PATCH(req)
    expect(res.status).toBe(200)
    expect(setMaintenanceMode).toHaveBeenCalledWith(true, 'Down for upgrades', '3:00 PM PT')
  })
})
