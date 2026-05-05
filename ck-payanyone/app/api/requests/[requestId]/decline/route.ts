import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { declineRequest } from '@/lib/db/requests'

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
    const updated = await declineRequest(requestId, session.user.id)
    return NextResponse.json({ request: updated })
  } catch (err: any) {
    const statusMap: Record<string, number> = {
      'Request not found': 404,
      Forbidden: 403,
    }
    const status = statusMap[err.message] ?? 422
    return NextResponse.json({ error: err.message }, { status })
  }
}
