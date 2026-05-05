import { prisma } from '@/lib/prisma'

export async function checkClosurePreconditions(userId: string): Promise<{ canClose: boolean; reason?: string }> {
  const pendingTxn = await prisma.transaction.findFirst({
    where: {
      OR: [{ senderId: userId }, { receiverId: userId }],
      status: { in: ['PENDING', 'PROCESSING'] },
    },
  })
  if (pendingTxn) return { canClose: false, reason: 'You have a pending payment. Cancel or wait for it to complete first.' }

  const balance = await prisma.balance.findUnique({ where: { userId } })
  if (!balance) return { canClose: true }

  if (Number(balance.ckBalance) > 0) return { canClose: false, reason: `Transfer your CK balance of $${Number(balance.ckBalance).toFixed(2)} before closing.` }
  if (Number(balance.ckMoneyBalance) > 0) return { canClose: false, reason: `Transfer your CK Money balance of $${Number(balance.ckMoneyBalance).toFixed(2)} before closing.` }
  if (Number(balance.ckInvestFiatBalance) > 0) return { canClose: false, reason: `Withdraw your Invest fiat balance of $${Number(balance.ckInvestFiatBalance).toFixed(2)} before closing.` }
  if (Number(balance.ckInvestCryptoValue) > 0) return { canClose: false, reason: 'Sell all crypto holdings before closing your account.' }

  return { canClose: true }
}

export async function closeAccount(userId: string) {
  const check = await checkClosurePreconditions(userId)
  if (!check.canClose) throw new Error(check.reason)

  await prisma.user.update({
    where: { id: userId },
    data: {
      handle: null,
      isRestricted: true,
    },
  })
  await prisma.moneyRequest.updateMany({
    where: { OR: [{ requesterId: userId }, { requesteeId: userId }], status: 'PENDING' },
    data: { status: 'CANCELLED' },
  })
  await prisma.device.deleteMany({ where: { userId } })
  await prisma.fundingSource.deleteMany({ where: { userId } })
}
