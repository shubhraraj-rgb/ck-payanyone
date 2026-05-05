import { NextResponse } from 'next/server'
import { forgotPasswordSchema } from '@/lib/schemas'
import { getUserByEmail } from '@/lib/db/users'

export async function POST(req: Request) {
  const body = await req.json()
  const parsed = forgotPasswordSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid email' }, { status: 400 })
  }

  const user = await getUserByEmail(parsed.data.email)
  if (user) {
    const token = Buffer.from(`${user.id}:${Date.now()}`).toString('base64')
    console.log(`[DEV] Password reset link: http://localhost:3000/reset-password?token=${token}`)
  }

  return NextResponse.json({ message: 'If that email exists, a reset link has been sent.' })
}
