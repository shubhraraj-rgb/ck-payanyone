import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { setAchOverride } from '@/lib/ach-overrides'

const schema = z.object({
  userId: z.string().min(1),
  rCode: z.enum(['R01', 'R02', 'R03', 'R08', 'R10', 'R29']),
})

export async function POST(req: NextRequest) {
  const body = schema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  setAchOverride(body.data.userId, body.data.rCode)
  return NextResponse.json({
    ok: true,
    message: `ACH override ${body.data.rCode} set for user ${body.data.userId}. Fires on next LINKED_BANK send.`,
  })
}
