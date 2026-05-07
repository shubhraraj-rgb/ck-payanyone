import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { setDefaultFundingSource } from '@/lib/db/funding-sources'

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { sourceId } = await req.json()
  if (!sourceId) return NextResponse.json({ error: 'sourceId required' }, { status: 400 })

  await setDefaultFundingSource(session.user.id, sourceId)
  return NextResponse.json({ ok: true })
}
