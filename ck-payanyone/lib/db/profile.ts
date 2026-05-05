import { prisma } from '@/lib/prisma'

export async function updateProfile(userId: string, data: {
  displayName?: string
}) {
  return prisma.user.update({ where: { id: userId }, data })
}

export async function getProfileForDisplay(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      handle: true,
      email: true,
      kycTier: true,
      ckMoneyEnrolled: true,
      ckInvestEnrolled: true,
      createdAt: true,
    },
  })
}
