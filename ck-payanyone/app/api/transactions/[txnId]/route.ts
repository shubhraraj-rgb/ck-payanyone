import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getTransactionById } from '@/lib/db/transactions'

export async function GET(
  _req: Request,
  context: { params: Promise<{ txnId: string }> }
) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { txnId } = await context.params
  const transaction = await getTransactionById(txnId)
  if (!transaction) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const isParty = transaction.senderId === session.user.id || transaction.receiverId === session.user.id
  if (!isParty) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  return NextResponse.json({ transaction })
}
