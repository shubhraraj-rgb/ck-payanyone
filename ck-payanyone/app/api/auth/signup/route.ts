import { NextResponse } from 'next/server'
import { signupSchema } from '@/lib/schemas'
import { createUser, getUserByEmail } from '@/lib/db/users'

export async function POST(req: Request) {
  const body = await req.json()
  const parsed = signupSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }

  const existing = await getUserByEmail(parsed.data.email)
  if (existing) {
    return NextResponse.json(
      { error: 'An account with this email already exists' },
      { status: 409 }
    )
  }

  const user = await createUser(parsed.data)
  return NextResponse.json({ userId: user.id }, { status: 201 })
}
