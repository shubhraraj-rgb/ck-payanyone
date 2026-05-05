import { prisma } from '@/lib/prisma'

export async function submitKyc(userId: string) {
  await prisma.user.update({ where: { id: userId }, data: { kycStatus: 'PENDING' } })

  // Auto-approve simulator — 2 seconds
  setTimeout(async () => {
    await prisma.user.update({
      where: { id: userId },
      data: { kycStatus: 'VERIFIED', kycTier: 'VERIFIED' },
    })
  }, 2000)
}

export async function getKycStatus(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { kycStatus: true, kycTier: true },
  })
}
