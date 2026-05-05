import { prisma } from '@/lib/prisma'
import { FundingSourceType } from '@prisma/client'

export async function getFundingSources(userId: string) {
  return prisma.fundingSource.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })
}

export async function addFundingSource(userId: string, data: {
  type: FundingSourceType
  displayName: string
  last4: string
}) {
  return prisma.fundingSource.create({
    data: { userId, ...data, isVerified: true },
  })
}

export async function removeFundingSource(userId: string, sourceId: string) {
  const pendingTxn = await prisma.transaction.findFirst({
    where: {
      senderId: userId,
      status: { in: ['PENDING', 'PROCESSING'] },
    },
  })
  if (pendingTxn) throw new Error('Cannot remove source with a pending transaction')

  return prisma.fundingSource.deleteMany({ where: { id: sourceId, userId } })
}

export async function setDefaultFundingSource(userId: string, sourceId: string) {
  await prisma.fundingSource.updateMany({ where: { userId }, data: { isDefault: false } })
  return prisma.fundingSource.update({ where: { id: sourceId }, data: { isDefault: true } })
}
