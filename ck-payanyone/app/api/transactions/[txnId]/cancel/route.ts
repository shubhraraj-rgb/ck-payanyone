import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { cancelTransaction } from '@/lib/db/transactions'

export async function POST(
  _req: Request,
  context: { params: Promise<{ txnId: string }> }
) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { txnId } = await context.params

  try {
    const transaction = await cancelTransaction(txnId, session.user.id)
    return NextResponse.json({ transaction })
  } catch (err: any) {
    if (err?.code === 'P2025') {
      return NextResponse.json({ error: 'Transaction cannot be cancelled' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
