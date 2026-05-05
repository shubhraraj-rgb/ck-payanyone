import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getBalance } from '@/lib/db/balances'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const balance = await getBalance(session.user.id)
  if (!balance) return NextResponse.json({ error: 'Balance not found' }, { status: 404 })

  return NextResponse.json({
    ckBalance: Number(balance.ckBalance),
    ckMoneyBalance: Number(balance.ckMoneyBalance),
    ckInvestFiatBalance: Number(balance.ckInvestFiatBalance),
    ckInvestCryptoValue: Number(balance.ckInvestCryptoValue),
  })
}
