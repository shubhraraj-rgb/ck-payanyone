import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createRequestSchema } from '@/lib/schemas/request'
import { createRequest, listPendingRequests } from '@/lib/db/requests'

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => null)
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const parsed = createRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 })
  }

  try {
    const request = await createRequest({
      requesterId: session.user.id,
      requesteeHandle: parsed.data.requesteeHandle,
      amount: parsed.data.amount,
      note: parsed.data.note,
    })
    return NextResponse.json({ request }, { status: 201 })
  } catch (err: any) {
    const status = err.message === 'User not found' ? 404 : 422
    return NextResponse.json({ error: err.message }, { status })
  }
}

export async function GET(_req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const requests = await listPendingRequests(session.user.id)
  return NextResponse.json({ requests })
}
