import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export async function createUser(data: {
  email: string
  password: string
  displayName: string
  legalName: string
  dob: string
  ssnLast4: string
}) {
  const passwordHash = await bcrypt.hash(data.password, 12)
  return prisma.user.create({
    data: {
      email: data.email.toLowerCase(),
      passwordHash,
      displayName: data.displayName,
      legalName: data.legalName,
      dob: new Date(data.dob),
      ssnLast4: data.ssnLast4,
      balance: { create: {} },
    },
    include: { balance: true },
  })
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { balance: true },
  })
}

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    include: { balance: true },
  })
}

export async function verifyPassword(plaintext: string, hash: string) {
  return bcrypt.compare(plaintext, hash)
}
