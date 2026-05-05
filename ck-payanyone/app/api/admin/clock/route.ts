import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { advanceClockForUser } from '@/lib/db/admin'

const schema = z.object({
  userId: z.string().min(1),
  shiftDays: z.number().int().min(1).max(30),
})

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await advanceClockForUser(body.data.userId, body.data.shiftDays)
  return NextResponse.json({
    ok: true,
    message: `Shifted weeklyResetAt back by ${body.data.shiftDays} day(s) for user ${body.data.userId}.`,
  })
}
