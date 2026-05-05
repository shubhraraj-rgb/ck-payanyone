// app/api/admin/users/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getAllUsers, updateUserAdmin, resetWeeklyLimit } from '@/lib/db/admin'

export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get('search') ?? undefined
  const users = await getAllUsers(search)
  return NextResponse.json({ users })
}

export async function PATCH(req: NextRequest) {
  const raw = await req.json()
  const { userId, action } = raw

  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 })

  if (action === 'RESET_WEEKLY_LIMIT') {
    await resetWeeklyLimit(userId)
    return NextResponse.json({ ok: true })
  }

  const update: Record<string, unknown> = {}
  if (raw.kycTier !== undefined) update.kycTier = raw.kycTier
  if (raw.isRestricted !== undefined) update.isRestricted = raw.isRestricted
  if (raw.reKycRequiredAt !== undefined) {
    update.reKycRequiredAt = raw.reKycRequiredAt ? new Date(raw.reKycRequiredAt) : null
  }

  const user = await updateUserAdmin(userId, update)
  return NextResponse.json({ user })
}
