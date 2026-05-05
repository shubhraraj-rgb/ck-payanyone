import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/db/users', () => ({
  createUser: vi.fn(),
  getUserByEmail: vi.fn(),
}))

import { POST } from '@/app/api/auth/signup/route'
import { createUser, getUserByEmail } from '@/lib/db/users'

describe('POST /api/auth/signup', () => {
  it('returns 400 for invalid input', async () => {
    const req = new Request('http://localhost/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email: 'not-an-email', password: 'weak' }),
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await POST(req)
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.error).toBeDefined()
  })

  it('returns 409 if email already exists', async () => {
    vi.mocked(getUserByEmail).mockResolvedValue({ id: '1' } as any)
    const req = new Request('http://localhost/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: 'existing@example.com',
        password: 'Password1!',
        displayName: 'Test',
        legalName: 'Test Legal',
        dob: '1990-01-01',
        ssnLast4: '1234',
      }),
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await POST(req)
    expect(res.status).toBe(409)
  })

  it('returns 201 and creates user for valid input', async () => {
    vi.mocked(getUserByEmail).mockResolvedValue(null)
    vi.mocked(createUser).mockResolvedValue({ id: 'new-id', email: 'new@example.com' } as any)
    const req = new Request('http://localhost/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: 'new@example.com',
        password: 'Password1!',
        displayName: 'New User',
        legalName: 'New Legal',
        dob: '1990-01-01',
        ssnLast4: '1234',
      }),
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await POST(req)
    expect(res.status).toBe(201)
  })
})
