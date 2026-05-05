import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { submitKyc, getKycStatus } from '@/lib/db/kyc'

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const status = await getKycStatus(session.user.id)
  return NextResponse.json(status)
}

export async function POST() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  await submitKyc(session.user.id)
  return NextResponse.json({ message: 'KYC submitted — auto-approving in 2 seconds' })
}
