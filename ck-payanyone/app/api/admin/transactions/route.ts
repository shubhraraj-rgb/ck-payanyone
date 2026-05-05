// app/api/admin/transactions/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getAllTransactions, forceTransactionState } from '@/lib/db/admin'

export async function GET() {
  const transactions = await getAllTransactions()
  return NextResponse.json({ transactions })
}

const patchSchema = z.object({
  transactionId: z.string(),
  status: z.enum(['CREATED', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVERSED', 'CANCELLED', 'EXPIRED']),
})

export async function PATCH(req: NextRequest) {
  const body = patchSchema.safeParse(await req.json())
  if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 })
  await forceTransactionState(body.data.transactionId, body.data.status)
  return NextResponse.json({ ok: true })
}
