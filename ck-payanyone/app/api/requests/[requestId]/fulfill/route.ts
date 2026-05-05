import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { fulfillRequest } from '@/lib/db/requests'

export async function POST(
  _req: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { requestId } = await context.params

  try {
    const updated = await fulfillRequest(requestId, session.user.id)
    return NextResponse.json({ request: updated })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Request not found': 404,
      Forbidden: 403,
      'Insufficient balance': 422,
      'Request has expired': 410,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
