import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { generateStepUpCode, verifyStepUpCode } from '@/lib/step-up'

// POST { action: 'generate' } → returns { code }
// POST { action: 'verify', code: '123456' } → returns { valid: true/false }
export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { action, code } = await req.json()

  if (action === 'generate') {
    const otp = generateStepUpCode(session.user.id)
    return NextResponse.json({ code: otp, message: 'Code generated (shown here for internal use)' })
  }

  if (action === 'verify') {
    const valid = verifyStepUpCode(session.user.id, code)
    return NextResponse.json({ valid })
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
}
