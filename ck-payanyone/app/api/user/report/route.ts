import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { z } from 'zod'

const schema = z.object({
  targetUserId: z.string(),
  txnId: z.string().optional(),
  reason: z.enum(['SCAM_FRAUD', 'HARASSMENT', 'IMPERSONATION', 'SPAM', 'OTHER']),
  details: z.string().max(500).optional(),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })

  console.log(`[REPORT] ${session.user.id} reported ${parsed.data.targetUserId}: ${parsed.data.reason} — ${parsed.data.details ?? ''}`)
  return NextResponse.json({ ok: true, message: 'Report submitted for review.' })
}
