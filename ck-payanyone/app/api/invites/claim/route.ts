import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { claimInvite } from '@/lib/db/invites'
import { z } from 'zod'

const claimSchema = z.object({
  token: z.string().min(1, 'Token is required'),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = claimSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })
  }

  try {
    const transaction = await claimInvite(parsed.data.token, session.user.id)
    return NextResponse.json({ transaction })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Invite not found or already claimed': 404,
      'This invite was not sent to your phone or email': 403,
      'User not found': 404,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
